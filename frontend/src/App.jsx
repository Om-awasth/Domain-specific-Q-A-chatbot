import { useEffect, useState } from "react";
import ChatMessage from "./components/ChatMessage";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5001";
const FALLBACK_DOMAINS = [
  { key: "programming-fundamentals", label: "Programming Fundamentals" },
  { key: "artificial-intelligence-and-emerging-tech", label: "Artificial Intelligence & Emerging Tech" },
  { key: "student-and-academic-domains", label: "Student & Academic Domains" },
  { key: "career-and-professional-guidance", label: "Career & Professional Guidance" },
  { key: "health-and-lifestyle", label: "Health & Lifestyle" },
  { key: "finance-and-daily-life", label: "Finance & Daily Life" },
  { key: "entertainment-and-hobbies", label: "Entertainment & Hobbies" },
  { key: "travel-and-local-guidance", label: "Travel & Local Guidance" },
];

export default function App() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content: "Ask me anything about your domain knowledge base.",
      sources: [],
    },
  ]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [domains, setDomains] = useState([]);
  const [selectedDomain, setSelectedDomain] = useState("");

  useEffect(() => {
    const loadDomains = async () => {
      try {
        const response = await fetch(`${API_BASE}/api/chat/domains`);
        const data = await response.json();
        if (!response.ok) {
          setDomains(FALLBACK_DOMAINS);
          return;
        }
        const loadedDomains = Array.isArray(data?.domains) ? data.domains : [];
        setDomains(loadedDomains.length ? loadedDomains : FALLBACK_DOMAINS);
      } catch {
        setDomains(FALLBACK_DOMAINS);
      }
    };

    loadDomains();
  }, []);

  const sendQuestion = async (event) => {
    event.preventDefault();
    const value = question.trim();
    if (!value || loading) return;

    const nextMessages = [...messages, { role: "user", content: value }];
    setMessages(nextMessages);
    setQuestion("");
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/api/chat/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: value,
          domain: selectedDomain || undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.details || data?.error || "Request failed");
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            data?.domainLabel && data?.domainSelectionMode
              ? `[${data.domainSelectionMode === "selected" ? "Selected" : "Auto-detected"} domain: ${data.domainLabel}]\n${data.answer}`
              : data.answer,
          sources: data.sources || [],
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Error: ${error.message}`,
          sources: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl h-[85vh] rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl flex flex-col">
        <header className="px-5 py-4 border-b border-slate-800">
          <h1 className="text-lg font-semibold">LLM-Powered Domain Q&A Chatbot (RAG)</h1>
          <p className="text-sm text-slate-400">React UI + Node.js Express backend + embeddings retrieval</p>
          <div className="mt-3 max-w-md">
            <label htmlFor="domain-select" className="mb-1 block text-xs text-slate-400">
              Domain
            </label>
            <select
              id="domain-select"
              value={selectedDomain}
              onChange={(e) => setSelectedDomain(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Auto Detect</option>
              {domains.map((domain) => (
                <option key={domain.key} value={domain.key}>
                  {domain.label}
                </option>
              ))}
            </select>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-5 space-y-3">
          {messages.map((message, index) => (
            <ChatMessage
              key={`${message.role}-${index}`}
              role={message.role}
              content={message.content}
              sources={message.sources}
            />
          ))}
          {loading && (
            <div className="text-sm text-slate-400">Generating answer...</div>
          )}
        </main>

        <form onSubmit={sendQuestion} className="p-4 border-t border-slate-800 flex gap-3">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a domain question..."
            className="flex-1 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
