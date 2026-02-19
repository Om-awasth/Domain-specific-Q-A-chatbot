export default function ChatMessage({ role, content, sources }) {
  const isUser = role === "user";

  return (
    <div className={`w-full flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-2xl rounded-2xl px-4 py-3 text-sm leading-6 border ${
          isUser
            ? "bg-blue-600 text-white border-blue-500"
            : "bg-slate-800 text-slate-100 border-slate-700"
        }`}
      >
        <p className="whitespace-pre-wrap">{content}</p>
        {!isUser && Array.isArray(sources) && sources.length > 0 && (
          <div className="mt-3 border-t border-slate-700 pt-2 text-xs text-slate-300">
            Sources: {sources.map((s) => s.title).join(", ")}
          </div>
        )}
      </div>
    </div>
  );
}
