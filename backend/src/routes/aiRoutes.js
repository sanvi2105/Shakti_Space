import express from "express";
import { GoogleGenAI, Type } from "@google/genai";
import PDFDocument from "pdfkit";
import { protect } from "../middleware/authMiddleware.js";
import Portfolio from "../models/portfolio.js"; // adjust path if your model filename differs
import Application from "../models/applicationModel.js";

const router = express.Router();
const ai = new GoogleGenAI({}); // uses GEMINI_API_KEY from .env

const MAX_TEXT_LENGTH = 2000;

// 1. Portfolio AI Chat
router.post("/chat", protect, async (req, res) => {
  try {
    const message = String(req.body?.message || "")
      .trim()
      .slice(0, MAX_TEXT_LENGTH);
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-10) : [];

    if (!message) {
      return res.status(400).json({ message: "Message is required." });
    }

    const contents = [
      ...history.map((m) => ({
        role: m.role === "user" ? "user" : "model",
        parts: [{ text: String(m.text || "").slice(0, MAX_TEXT_LENGTH) }],
      })),
      { role: "user", parts: [{ text: message }] },
    ];

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents,
      config: {
        systemInstruction:
          "You are AI Mentor for ShaktiSpace. Give practical, clear career, skill-building, and interview advice.",
      },
    });

    return res.json({ reply: response.text || "" });
  } catch (err) {
    console.error("chat error:", err);
    return res.status(500).json({ message: "Could not reach AI chatbot." });
  }
});

// 2. Portfolio AI Generator (Structured JSON + MongoDB upsert)
router.post("/portfolio/generate", protect, async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim().slice(0, 120);
    const userDetails = String(req.body?.userDetails || "")
      .trim()
      .slice(0, MAX_TEXT_LENGTH);

    if (!userDetails) {
      return res.status(400).json({ message: "Please share your skills or experience." });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: JSON.stringify({ name, userDetails }),
      config: {
        systemInstruction:
          "Create a clean, truthful portfolio for a ShaktiSpace user based only on their provided details. Do not invent fake employers.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            headline: { type: Type.STRING },
            about: { type: Type.STRING },
            availability: { type: Type.STRING },
            skills: { type: Type.ARRAY, items: { type: Type.STRING } },
            services: { type: Type.ARRAY, items: { type: Type.STRING } },
            experience: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  duration: { type: Type.STRING },
                  description: { type: Type.STRING },
                },
                required: ["title", "description"],
              },
            },
          },
          required: ["headline", "about", "skills"],
        },
      },
    });

    let generated = {};
    try {
      generated = JSON.parse(response.text || "{}");
    } catch {
      return res.status(502).json({ message: "Invalid portfolio format from AI." });
    }

    const portfolio = await Portfolio.findOneAndUpdate(
      { user: req.user._id },
      {
        $set: {
          name: name || generated.name || "",
          headline: generated.headline || "",
          about: generated.about || "",
          availability: generated.availability || "",
          skills: Array.isArray(generated.skills) ? generated.skills : [],
          services: Array.isArray(generated.services) ? generated.services : [],
          experience: Array.isArray(generated.experience) ? generated.experience : [],
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    return res.json({ portfolio });
  } catch (err) {
    console.error("portfolio generate error:", err);
    return res.status(500).json({ message: "Failed to generate portfolio." });
  }
});

// 3. Get Saved Portfolio
router.get("/portfolio/me", protect, async (req, res) => {
  try {
    const portfolio = await Portfolio.findOne({ user: req.user._id }).lean();
    return res.json({ portfolio: portfolio || null });
  } catch (err) {
    console.error("portfolio fetch error:", err);
    return res.status(500).json({ message: "Failed to load portfolio." });
  }
});

// 4. Download Portfolio PDF
router.get("/portfolio/download", protect, async (req, res) => {
  try {
    const portfolio = await Portfolio.findOne({ user: req.user._id }).lean();
    if (!portfolio) {
      return res.status(404).json({ message: "No saved portfolio found." });
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'attachment; filename="ShaktiSpace-Portfolio.pdf"');

    const doc = new PDFDocument({ margin: 50 });
    doc.on("error", (err) => {
      console.error("pdf stream error:", err);
      if (!res.headersSent) {
        res.status(500).json({ message: "Failed to generate PDF." });
      }
    });
    doc.pipe(res);

    doc.fontSize(22).text(portfolio.name || "Portfolio");
    if (portfolio.headline) {
      doc.moveDown(0.4).fontSize(13).fillColor("#5b21b6").text(portfolio.headline);
    }
    doc.fillColor("#111827");
    if (portfolio.about) {
      doc.moveDown(1).fontSize(11).text(portfolio.about);
    }
    if (portfolio.skills?.length) {
      doc.moveDown(1).fontSize(13).text("Skills");
      doc.fontSize(10).text(portfolio.skills.join(", "));
    }
    if (portfolio.experience?.length) {
      doc.moveDown(1).fontSize(13).text("Experience");
      for (const exp of portfolio.experience) {
        doc
          .moveDown(0.5)
          .fontSize(11)
          .text(`${exp.title} ${exp.duration ? `(${exp.duration})` : ""}`);
        if (exp.description) doc.fontSize(10).text(exp.description);
      }
    }

    doc.end();
  } catch (err) {
    console.error("pdf error:", err);
    if (!res.headersSent) {
      return res.status(500).json({ message: "Failed to generate PDF." });
    }
  }
});

// 5. Work Hub Voice Job Recommendations
router.post("/recommend-jobs", protect, async (req, res) => {
  try {
    const transcript = String(req.body?.transcript || "")
      .trim()
      .slice(0, MAX_TEXT_LENGTH);
    if (!transcript) {
      return res.status(400).json({ message: "Voice transcript is required." });
    }

    const rawDocs = await Application.find({ jobTitle: { $exists: true, $ne: "" } })
      .sort({ createdAt: -1 })
      .select("jobTitle skills experience availability whyHire")
      .limit(60)
      .lean();

    const uniqueRolesMap = new Map();
    for (const doc of rawDocs) {
      const key = doc.jobTitle.trim().toLowerCase();
      if (!uniqueRolesMap.has(key)) {
        uniqueRolesMap.set(key, {
          jobTitle: doc.jobTitle.trim(),
          skills: doc.skills || "",
          experience: doc.experience || "",
          availability: doc.availability || "",
        });
      }
    }

    const candidates = Array.from(uniqueRolesMap.values()).slice(0, 25);
    if (candidates.length === 0) {
      return res.json({ recommendations: [] });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: JSON.stringify({ transcript, candidates }),
      config: {
        systemInstruction:
          "You are a job matching assistant for ShaktiSpace. Given a user's spoken/text preference and a list of available jobTitle candidates, return the top 1 to 5 best matches ONLY from the provided jobTitle values. Never invent new titles.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            matches: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  jobTitle: { type: Type.STRING },
                  reason: { type: Type.STRING },
                },
                required: ["jobTitle", "reason"],
              },
            },
          },
          required: ["matches"],
        },
      },
    });

    const allowedTitles = new Set(candidates.map((c) => c.jobTitle));
    let parsedMatches = [];
    try {
      const json = JSON.parse(response.text || "{}");
      parsedMatches = Array.isArray(json.matches) ? json.matches : [];
    } catch {
      parsedMatches = [];
    }

    const recommendations = parsedMatches
      .filter((m) => allowedTitles.has(m.jobTitle))
      .slice(0, 5);

    if (recommendations.length === 0) {
      const terms = transcript.toLowerCase().split(/\W+/).filter(Boolean);
      const fallback = candidates
        .map((c) => {
          const hay = `${c.jobTitle} ${c.skills} ${c.availability}`.toLowerCase();
          const score = terms.reduce((acc, t) => acc + (hay.includes(t) ? 1 : 0), 0);
          return { jobTitle: c.jobTitle, score };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 3)
        .map((item) => ({
          jobTitle: item.jobTitle,
          reason: "Matched based on your spoken keywords and role details.",
        }));
      return res.json({ recommendations: fallback });
    }

    return res.json({ recommendations });
  } catch (err) {
    console.error("recommend-jobs error:", err);
    return res.status(500).json({ message: "Failed to recommend jobs." });
  }
});

export default router;