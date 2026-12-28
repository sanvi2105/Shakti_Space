import React, { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FaChalkboardTeacher,
  FaUtensils,
  FaHandsHelping,
  FaBirthdayCake,
  FaBoxes,
  FaMotorcycle,
  FaPaintBrush,
  FaLaptopCode,
  FaMicrophone,
  FaSearch,
} from "react-icons/fa";
import { motion } from "framer-motion";
import { SlideLeft } from "../../utility/animation";

const JOBS = [
  {
    id: "Tutor",
    titleKey: "tutor",
    descKey: "tutorDesc",
    meta: "Part-time | Local | ₹200/hr",
    icon: FaChalkboardTeacher,
    iconClass: "text-orange-300",
    delay: 0.3,
  },
  {
    id: "Home Cook",
    titleKey: "homeCook",
    descKey: "homeCookdesc",
    meta: "Flexible Hours | Local | ₹250/day",
    icon: FaUtensils,
    iconClass: "text-blue-700",
    delay: 0.6,
  },
  {
    id: "House Helper",
    titleKey: "houseHelper",
    descKey: "houseHelperdesc",
    meta: "Part-time | Local | ₹150/day",
    icon: FaHandsHelping,
    iconClass: "text-purple-600",
    delay: 0.9,
  },
  {
    id: "Baking Helper",
    titleKey: "bakingHelper",
    descKey: "bakingHelperdesc",
    meta: "Part-time | Local | ₹200/day",
    icon: FaBirthdayCake,
    iconClass: "text-green-500",
    delay: 0.4,
  },
  {
    id: "Packing Assistant",
    titleKey: "packingAssistant",
    descKey: "packingAssistantdesc",
    meta: "Part-time | Local | ₹150/day",
    icon: FaBoxes,
    iconClass: "text-red-600",
    delay: 0.5,
  },
  {
    id: "Delivery Person",
    titleKey: "deliveryPerson",
    descKey: "deliveryPersondesc",
    meta: "Part-time | Local | ₹250/day",
    icon: FaMotorcycle,
    iconClass: "text-red-900",
    delay: 0.6,
  },
  {
    id: "Freelance Designer",
    titleKey: "freelanceDesigner",
    descKey: "freelanceDesignerdesc",
    meta: "Part-time | Remote | ₹250/day",
    icon: FaPaintBrush,
    iconClass: "text-yellow-700",
    delay: 0.1,
  },
  {
    id: "Social Media Assistant",
    titleKey: "socialmediaAssistant",
    descKey: "socialmediaAssistantdesc",
    meta: "Part-time | Remote | ₹200/day",
    icon: FaLaptopCode,
    iconClass: "text-orange-500",
    delay: 0.2,
  },
  {
    id: "Event Organizer",
    titleKey: "eventOrganiser",
    descKey: "eventOrganiserdesc",
    meta: "Part-time | Local | ₹300/day",
    icon: FaHandsHelping,
    iconClass: "text-blue-300",
    delay: 0.3,
  },
];

const JobPortal = () => {
  const { t, i18n } = useTranslation();
  const [selectedJob, setSelectedJob] = useState(null);
  const [appliedJobs, setAppliedJobs] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");

  // Voice + AI recommendation state
  const [transcript, setTranscript] = useState("");
  const [recommendations, setRecommendations] = useState([]);
  const [isListening, setIsListening] = useState(false);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [aiStatus, setAiStatus] = useState("");
  const recognitionRef = useRef(null);

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    experience: "",
    skills: "",
    availability: "",
    whyHire: "",
  });

  const handleApplyClick = (jobTitle) => {
    setSelectedJob(jobTitle);
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return JOBS;
    return JOBS.filter((job) => {
      const haystack = `${job.id} ${t(job.titleKey)} ${t(job.descKey)} ${job.meta}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [searchQuery, t]);

  const toggleVoiceInput = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setAiStatus("Voice input is not supported in this browser. Type your preference below.");
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = i18n.language?.startsWith("hi") ? "hi-IN" : "en-IN";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let combined = "";
      for (let i = 0; i < event.results.length; i += 1) {
        combined += event.results[i][0].transcript;
      }
      setTranscript(combined);
    };

    recognition.onerror = () => {
      setIsListening(false);
      setAiStatus("Microphone access failed or was cancelled.");
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    setAiStatus("");
    recognition.start();
  };

  const handleRecommendJobs = async (textInput) => {
    const cleaned = (textInput || "").trim();
    const token = localStorage.getItem("token");

    if (!cleaned) {
      setAiStatus("Speak or type the kind of work you want first.");
      return;
    }
    if (!token) {
      setAiStatus("Please sign in to use AI voice recommendations.");
      return;
    }

    setLoadingRecs(true);
    setAiStatus("");
    try {
      const res = await fetch("/api/ai/recommend-jobs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ transcript: cleaned }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiStatus(data.message || "Could not fetch recommendations.");
        return;
      }
      const list = Array.isArray(data.recommendations) ? data.recommendations : [];
      setRecommendations(list);
      if (list.length === 0) {
        setAiStatus("No matching roles found yet. Try describing your skills differently.");
      }
    } catch {
      setAiStatus("Network error while getting recommendations.");
    } finally {
      setLoadingRecs(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const token = localStorage.getItem("token");
    if (!token) {
      alert("You must be logged in to apply!");
      return;
    }

    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        credentials: "include",
        body: JSON.stringify({
          ...formData,
          jobTitle: selectedJob,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        alert("Application submitted ✅");
        setAppliedJobs((prev) =>
          prev.includes(selectedJob) ? prev : [...prev, selectedJob]
        );
        setSelectedJob(null);
        setFormData({
          name: "",
          phone: "",
          email: "",
          address: "",
          experience: "",
          skills: "",
          availability: "",
          whyHire: "",
        });
      } else {
        alert(data.message || "Something went wrong!");
      }
    } catch (err) {
      console.log(err);
      alert("Network error. Try again!");
    }
  };

  return (
    <div className="container py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-center mb-2">{t("workHub")}</h1>
        <h2 className="text-2xl font-bold text-center text-gray-800">
          {t("exploreJobs")}
        </h2>
      </div>

      {/* Search Bar */}
      <div className="max-w-xl mx-auto flex items-center gap-2">
        <div className="relative flex-1">
          <FaSearch className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search roles, skills, remote, or pay..."
            aria-label="Search jobs"
            className="w-full pl-10 pr-4 py-2.5 border rounded-full bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-pink-500"
          />
        </div>
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="px-4 py-2 text-sm rounded-full border bg-white text-gray-600 hover:bg-gray-50"
          >
            Clear
          </button>
        )}
      </div>

      {/* Voice + AI Recommendation Strip */}
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggleVoiceInput}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold text-white transition ${
              isListening
                ? "bg-red-600 hover:bg-red-700"
                : "bg-indigo-700 hover:bg-indigo-800"
            }`}
          >
            <FaMicrophone className="w-4 h-4" />
            {isListening ? "Stop Listening" : "Speak Job Preference"}
          </button>

          <input
            type="text"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Or type what you want (e.g., cooking in evenings, remote design, teaching)..."
            className="flex-1 min-w-[220px] px-4 py-2.5 rounded-full border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />

          <button
            type="button"
            disabled={loadingRecs}
            onClick={() => handleRecommendJobs(transcript)}
            className="px-5 py-2.5 rounded-full text-sm font-semibold bg-pink-600 text-white hover:bg-pink-700 disabled:opacity-50 transition"
          >
            {loadingRecs ? "Matching..." : "AI Recommend"}
          </button>
        </div>

        {aiStatus && <p className="text-sm text-indigo-900">{aiStatus}</p>}

        {recommendations.length > 0 && (
          <div className="space-y-3 pt-1">
            <h3 className="text-sm font-bold uppercase tracking-wide text-indigo-900">
              Recommended for You
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {recommendations.map((rec) => {
                const matchedJob = JOBS.find(
                  (j) => j.id.toLowerCase() === String(rec.jobTitle || "").toLowerCase()
                );
                const label = matchedJob ? t(matchedJob.titleKey) : rec.jobTitle;
                const isApplied = appliedJobs.includes(rec.jobTitle);

                return (
                  <div
                    key={rec.jobTitle}
                    className="rounded-xl bg-white border border-indigo-200 p-4 shadow-sm flex flex-col justify-between gap-3"
                  >
                    <div>
                      <h4 className="font-bold text-gray-900">{label}</h4>
                      <p className="text-xs text-gray-600 mt-1">{rec.reason}</p>
                    </div>
                    <button
                      type="button"
                      disabled={isApplied}
                      onClick={() => handleApplyClick(rec.jobTitle)}
                      className={`w-full py-2 rounded-full text-sm font-semibold transition ${
                        isApplied
                          ? "bg-green-500 text-white cursor-not-allowed"
                          : "bg-indigo-700 text-white hover:bg-indigo-800"
                      }`}
                    >
                      {isApplied ? t("applied") : t("apply")}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Job Cards Grid */}
      {filteredJobs.length === 0 ? (
        <p className="text-center text-gray-500 py-8">
          No jobs match &ldquo;{searchQuery}&rdquo;.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredJobs.map((job) => {
            const Icon = job.icon;
            const isApplied = appliedJobs.includes(job.id);

            return (
              <motion.div
                key={job.id}
                variants={SlideLeft(job.delay)}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                className="p-6 rounded-xl shadow-lg hover:shadow-2xl transition transform hover:-translate-y-1 bg-white flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-4 mb-4 !text-secondary">
                    <Icon className={`w-10 h-10 ${job.iconClass}`} />
                    <h2 className="font-bold text-xl">{t(job.titleKey)}</h2>
                  </div>
                  <p className="text-gray-600 mb-3">{t(job.descKey)}</p>
                  <p className="text-sm text-gray-400 mb-4">{job.meta}</p>
                </div>

                <button
                  type="button"
                  onClick={() => handleApplyClick(job.id)}
                  disabled={isApplied}
                  className={`w-full py-2 rounded-full font-semibold transition duration-300 ${
                    isApplied
                      ? "bg-green-500 text-white cursor-not-allowed"
                      : "bg-pink-600 text-white hover:bg-pink-700 active:scale-95"
                  }`}
                >
                  {isApplied ? t("applied") : t("apply")}
                </button>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Application Modal */}
      {selectedJob && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white w-full max-w-2xl rounded-2xl p-8 shadow-2xl relative overflow-y-auto max-h-[90vh]">
            <button
              type="button"
              onClick={() => setSelectedJob(null)}
              className="absolute top-4 right-4 text-gray-500 hover:text-red-500 text-xl"
            >
              ✕
            </button>

            <h2 className="text-2xl font-bold mb-6">
              {t("applyFor")} {selectedJob}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <input
                type="text"
                name="name"
                placeholder={t("fullName")}
                value={formData.name}
                onChange={handleChange}
                required
                className="w-full border p-3 rounded-lg"
              />

              <input
                type="tel"
                name="phone"
                placeholder="Phone Number"
                value={formData.phone}
                onChange={handleChange}
                required
                className="w-full border p-3 rounded-lg"
              />

              <input
                type="email"
                name="email"
                placeholder="Email Address"
                value={formData.email}
                onChange={handleChange}
                required
                className="w-full border p-3 rounded-lg"
              />

              <textarea
                name="address"
                placeholder="Address"
                value={formData.address}
                onChange={handleChange}
                required
                rows="2"
                className="w-full border p-3 rounded-lg"
              />

              <textarea
                name="experience"
                placeholder="Previous Experience (if any)"
                value={formData.experience}
                onChange={handleChange}
                rows="2"
                className="w-full border p-3 rounded-lg"
              />

              <textarea
                name="skills"
                placeholder="Skills (e.g. Cooking, Teaching, Designing...)"
                value={formData.skills}
                onChange={handleChange}
                rows="2"
                className="w-full border p-3 rounded-lg"
              />

              <select
                name="availability"
                value={formData.availability}
                onChange={handleChange}
                required
                className="w-full border p-3 rounded-lg"
              >
                <option value="">Select Availability</option>
                <option value="Morning">Morning</option>
                <option value="Afternoon">Afternoon</option>
                <option value="Evening">Evening</option>
                <option value="Full Time">Full Time</option>
              </select>

              <textarea
                name="whyHire"
                placeholder="Why should we hire you?"
                value={formData.whyHire}
                onChange={handleChange}
                rows="3"
                className="w-full border p-3 rounded-lg"
              />

              <div className="flex justify-end gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => setSelectedJob(null)}
                  className="px-6 py-2 bg-gray-400 text-white rounded-full"
                >
                  {t("cancel")}
                </button>

                <button
                  type="submit"
                  className="px-6 py-2 bg-green-500 text-white rounded-full hover:bg-green-600 transition"
                >
                  {t("submit")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default JobPortal;