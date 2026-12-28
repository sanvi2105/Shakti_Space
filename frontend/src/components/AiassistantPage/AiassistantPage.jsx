import React, { useEffect, useState } from "react";
import axios from "axios";

const getAuthHeaders = () => {
  const token = localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const AiassistantPage = () => {
  // Chat state
  const [messages, setMessages] = useState([
    {
      role: "model",
      text: "Hi! Ask me anything about jobs, skills, interviews, or building your portfolio.",
    },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");

  // Portfolio builder state
  const [name, setName] = useState("");
  const [userDetails, setUserDetails] = useState("");
  const [portfolio, setPortfolio] = useState(null);
  const [portfolioLoading, setPortfolioLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [portfolioError, setPortfolioError] = useState("");
  const [portfolioSuccess, setPortfolioSuccess] = useState("");

  useEffect(() => {
    const fetchPortfolio = async () => {
      try {
        const res = await axios.get("/api/ai/portfolio/me", {
          headers: getAuthHeaders(),
        });
        if (res.data?.portfolio) {
          setPortfolio(res.data.portfolio);
          if (res.data.portfolio.name) setName(res.data.portfolio.name);
        }
      } catch {
        // No saved portfolio yet
      }
    };
    fetchPortfolio();
  }, []);

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;

    const userMsg = { role: "user", text: chatInput.trim() };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setChatInput("");
    setChatError("");
    setChatLoading(true);

    try {
      const res = await axios.post(
        "/api/ai/chat",
        { message: userMsg.text, history: messages },
        { headers: getAuthHeaders() }
      );
      setMessages([...nextHistory, { role: "model", text: res.data.reply }]);
    } catch (err) {
      setChatError(err.response?.data?.message || "Could not reach AI chatbot.");
    } finally {
      setChatLoading(false);
    }
  };

  const handleUseChatNotes = () => {
    const combined = messages
      .filter((m) => m.role === "user")
      .map((m) => m.text)
      .join("\n");
    if (combined) {
      setUserDetails(combined);
      setPortfolioSuccess("Copied your chat messages into Portfolio Builder.");
      setPortfolioError("");
    }
  };

  const handleGeneratePortfolio = async (e) => {
    e.preventDefault();
    if (!userDetails.trim() || portfolioLoading) return;

    setPortfolioError("");
    setPortfolioSuccess("");
    setPortfolioLoading(true);

    try {
      const res = await axios.post(
        "/api/ai/portfolio/generate",
        { name: name.trim(), userDetails: userDetails.trim() },
        { headers: getAuthHeaders() }
      );
      setPortfolio(res.data.portfolio);
      setPortfolioSuccess("Portfolio saved to your account. Ready to download as PDF.");
    } catch (err) {
      setPortfolioError(err.response?.data?.message || "Failed to generate portfolio.");
    } finally {
      setPortfolioLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    setPortfolioError("");
    try {
      const res = await axios.get("/api/ai/portfolio/download", {
        headers: getAuthHeaders(),
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "ShaktiSpace-Portfolio.pdf");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setPortfolioError(err.response?.data?.message || "Please generate a portfolio first.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section className="min-h-screen bg-[#faf9fc] py-10 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Editorial Header matching ShaktiSpace */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="inline-block text-xs font-semibold tracking-wider uppercase px-3 py-1 rounded-full bg-[#ede9fe] text-[#5b21b6] mb-3">
            Gemini Career Studio
          </span>
          <h1
            className="text-3xl md:text-4xl font-bold text-[#4c1d95] mb-2"
            style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
          >
            AI Assistant &amp; Portfolio Builder
          </h1>
          <p className="text-gray-600 text-sm md:text-base">
            Ask career questions, turn your everyday skills into a structured portfolio, and export a clean PDF.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left: Chatbot */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-[#ece7f8] shadow-[0_10px_30px_rgba(76,29,149,0.06)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#f1eef9] flex items-center justify-between">
              <div>
                <h2
                  className="text-lg font-bold text-[#1f2937] m-0"
                  style={{ fontFamily: "Georgia, serif" }}
                >
                  Career Chat
                </h2>
                <p className="text-xs text-gray-500 m-0">Context-aware guidance</p>
              </div>
              <button
                type="button"
                onClick={handleUseChatNotes}
                className="text-xs font-semibold text-[#5b21b6] bg-[#f5f3ff] hover:bg-[#ede9fe] px-3 py-1.5 rounded-full transition"
              >
                Use chat as notes
              </button>
            </div>

            <div className="p-5">
              <div className="h-[340px] overflow-y-auto space-y-3 pr-1 mb-4">
                {messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                        m.role === "user"
                          ? "bg-[#5b21b6] text-white rounded-br-sm"
                          : "bg-[#f8f7fc] text-gray-800 border border-[#ebe6f7] rounded-bl-sm"
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="text-xs text-[#5b21b6] font-medium px-2">
                    Thinking...
                  </div>
                )}
              </div>

              {chatError && (
                <div className="mb-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {chatError}
                </div>
              )}

              <form onSubmit={handleSendChat} className="flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask about roles, prep, or skills..."
                  className="flex-1 rounded-full border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:border-[#5b21b6]"
                />
                <button
                  type="submit"
                  disabled={chatLoading}
                  className="rounded-full bg-[#5b21b6] hover:bg-[#4c1d95] disabled:opacity-60 text-white text-sm font-semibold px-5 py-2.5 transition"
                >
                  Send
                </button>
              </form>
            </div>
          </div>

          {/* Right: Portfolio Generator + Preview */}
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-white rounded-2xl border border-[#ece7f8] shadow-[0_10px_30px_rgba(76,29,149,0.06)] p-6">
              <h2
                className="text-lg font-bold text-[#1f2937] mb-1"
                style={{ fontFamily: "Georgia, serif" }}
              >
                Generate Portfolio
              </h2>
              <p className="text-xs text-gray-500 mb-4">
                Structured with Gemini JSON schema and saved to your profile.
              </p>

              {portfolioError && (
                <div className="mb-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {portfolioError}
                </div>
              )}
              {portfolioSuccess && (
                <div className="mb-3 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                  {portfolioSuccess}
                </div>
              )}

              <form onSubmit={handleGeneratePortfolio} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Ananya Sharma"
                    className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#5b21b6]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Skills, Experience &amp; Availability
                  </label>
                  <textarea
                    rows={4}
                    value={userDetails}
                    onChange={(e) => setUserDetails(e.target.value)}
                    placeholder="Share your real work, projects, or freelance skills..."
                    className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#5b21b6]"
                  />
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={portfolioLoading}
                    className="rounded-full bg-[#5b21b6] hover:bg-[#4c1d95] disabled:opacity-60 text-white text-sm font-semibold px-6 py-2.5 transition"
                  >
                    {portfolioLoading ? "Generating..." : "Generate Portfolio"}
                  </button>

                  {portfolio && (
                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      disabled={downloading}
                      className="rounded-full border border-[#5b21b6] text-[#5b21b6] hover:bg-[#f5f3ff] disabled:opacity-60 text-sm font-semibold px-5 py-2.5 transition"
                    >
                      {downloading ? "Preparing PDF..." : "Download PDF"}
                    </button>
                  )}
                </div>
              </form>
            </div>

            {portfolio && (
              <div className="bg-white rounded-2xl border border-[#ece7f8] shadow-[0_10px_30px_rgba(76,29,149,0.06)] p-6">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <h3
                      className="text-xl font-bold text-[#1f2937] m-0"
                      style={{ fontFamily: "Georgia, serif" }}
                    >
                      {portfolio.name || "Your Portfolio"}
                    </h3>
                    <p className="text-sm font-semibold text-[#5b21b6] mt-1 mb-0">
                      {portfolio.headline}
                    </p>
                  </div>
                  {portfolio.availability && (
                    <span className="text-xs font-medium px-3 py-1 rounded-full bg-[#f3f4f6] text-gray-700">
                      {portfolio.availability}
                    </span>
                  )}
                </div>

                <p className="text-sm text-gray-600 leading-relaxed mb-4">
                  {portfolio.about}
                </p>

                {portfolio.skills?.length > 0 && (
                  <div className="mb-4">
                    <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
                      Skills
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {portfolio.skills.map((skill, i) => (
                        <span
                          key={i}
                          className="text-xs font-medium px-3 py-1 rounded-full bg-[#ede9fe] text-[#4c1d95]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {portfolio.experience?.length > 0 && (
                  <div className="mb-4">
                    <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
                      Experience
                    </div>
                    <div className="space-y-2.5">
                      {portfolio.experience.map((exp, i) => (
                        <div
                          key={i}
                          className="rounded-xl bg-[#faf9fc] border border-[#efeaf9] p-3"
                        >
                          <div className="text-sm font-semibold text-gray-900">
                            {exp.title}
                            {exp.duration ? (
                              <span className="text-xs font-normal text-gray-500 ml-2">
                                ({exp.duration})
                              </span>
                            ) : null}
                          </div>
                          {exp.description && (
                            <p className="text-xs text-gray-600 mt-1 mb-0">
                              {exp.description}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {portfolio.services?.length > 0 && (
                  <div className="text-xs text-gray-700">
                    <span className="font-semibold text-gray-900">Services: </span>
                    {portfolio.services.join(" · ")}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default AiassistantPage;