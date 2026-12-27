import React, { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  Send,
  Copy,
  Check,
  Trash2,
  MessageSquareText,
  Languages,
  FileText,
  Lightbulb,
} from "lucide-react";

// FIX: VITE_API_URL may already end with "/api" (e.g. http://localhost:5000/api).
// Remove trailing slashes and a trailing "/api", then add "/api" exactly once.
const RAW_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";
const API_URL = `${RAW_BASE.replace(/\/+$/, "").replace(/\/api$/, "")}/api`;

const TOKEN_KEYS = [
  "token",
  "accessToken",
  "conexaToken",
  "conexa_token",
  "authToken",
  "jwt",
];

const getToken = () => {
  for (const store of [localStorage, sessionStorage]) {
    for (const key of TOKEN_KEYS) {
      const value = store.getItem(key);
      if (value) return value.replace(/^"|"$/g, "");
    }
    for (let i = 0; i < store.length; i++) {
      try {
        const parsed = JSON.parse(store.getItem(store.key(i)));
        const found =
          parsed?.token || parsed?.accessToken || parsed?.data?.token;
        if (typeof found === "string") return found;
      } catch {
        /* not JSON */
      }
    }
  }
  return "";
};

const SUGGESTIONS = [
  { icon: MessageSquareText, label: "Reply to a message", prompt: "Help me write a friendly reply to this message: " },
  { icon: FileText, label: "Summarize text", prompt: "Summarize this in 3 bullet points: " },
  { icon: Languages, label: "Translate", prompt: "Translate this to English: " },
  { icon: Lightbulb, label: "Brainstorm", prompt: "Give me 5 ideas for " },
];

function AIPage() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState(null);

  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const ask = async (history) => {
    setLoading(true);
    setError("");
    try {
      const token = getToken();
      const res = await fetch(`${API_URL}/ai/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          messages: history.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || "AI request failed");

      setMessages((cur) => [
        ...cur,
        { id: Date.now(), role: "assistant", content: data.reply || "..." },
      ]);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const send = () => {
    const text = input.trim();
    if (!text || loading) return;

    const next = [...messages, { id: Date.now(), role: "user", content: text }];
    setMessages(next);
    setInput("");
    ask(next);
  };

  const retry = () => {
    if (!loading && messages.length) ask(messages);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const copy = async (m) => {
    try {
      await navigator.clipboard.writeText(m.content);
      setCopiedId(m.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      /* ignore */
    }
  };

  const clearChat = () => {
    setMessages([]);
    setError("");
    setInput("");
  };

  const useSuggestion = (prompt) => {
    setInput(prompt);
    inputRef.current?.focus();
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-white dark:bg-[#0c1018]">
      {/* Header */}
      <div className="flex h-[72px] shrink-0 items-center justify-between border-b border-slate-200 px-4 dark:border-white/[0.06]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white">
            <Sparkles size={19} />
          </div>
          <div>
            <h1 className="text-base font-bold leading-tight">Conexa AI</h1>
            <p className="text-xs text-slate-400">Your assistant inside Conexa</p>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={clearChat}
            className="flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-slate-500 transition hover:bg-slate-100 dark:hover:bg-white/[0.05]"
          >
            <Trash2 size={15} />
            New chat
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50/70 px-4 py-6 dark:bg-[#080b12]">
        <div className="mx-auto max-w-3xl">
          {messages.length === 0 && (
            <div className="flex flex-col items-center px-2 py-10 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-lg shadow-indigo-500/20">
                <Sparkles size={28} />
              </div>
              <h2 className="text-lg font-bold">How can I help?</h2>
              <p className="mt-1 text-sm text-slate-400">
                Ask anything, or pick a shortcut.
              </p>

              <div className="mt-6 grid w-full max-w-md grid-cols-2 gap-2">
                {SUGGESTIONS.map(({ icon: Icon, label, prompt }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => useSuggestion(prompt)}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-left text-xs font-medium text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-slate-300 dark:hover:bg-indigo-500/10"
                  >
                    <Icon size={16} className="shrink-0 text-indigo-500" />
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => {
            const mine = m.role === "user";
            return (
              <div
                key={m.id}
                className={`mb-4 flex ${mine ? "justify-end" : "justify-start"}`}
              >
                <div className="max-w-[85%] md:max-w-[70%]">
                  <div
                    className={`whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-6 ${
                      mine
                        ? "rounded-br-md bg-indigo-500 text-white shadow-md shadow-indigo-500/10"
                        : "rounded-bl-md bg-white text-slate-700 shadow-sm dark:bg-[#151a24] dark:text-slate-200"
                    }`}
                  >
                    {m.content}
                  </div>

                  {!mine && (
                    <button
                      type="button"
                      onClick={() => copy(m)}
                      className="mt-1.5 flex items-center gap-1 text-[10px] font-medium text-slate-400 hover:text-indigo-500"
                    >
                      {copiedId === m.id ? <Check size={12} /> : <Copy size={12} />}
                      {copiedId === m.id ? "Copied" : "Copy"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="mb-4 flex items-center gap-2">
              <div className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-white px-4 py-3 shadow-sm dark:bg-[#151a24]">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:100ms]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:200ms]" />
              </div>
              <span className="text-[10px] text-slate-400">Thinking...</span>
            </div>
          )}

          {error && (
            <div className="mb-4 flex items-center justify-between gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
              <span>{error}</span>
              <button type="button" onClick={retry} className="font-semibold underline">
                Try again
              </button>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-slate-200 bg-white p-3 dark:border-white/[0.06] dark:bg-[#0c1018]">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 shadow-sm dark:border-white/[0.06] dark:bg-white/[0.03]">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              maxLength={4000}
              placeholder="Ask Conexa AI..."
              className="max-h-32 min-h-[38px] flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-slate-400"
            />
            <button
              type="button"
              onClick={send}
              disabled={!input.trim() || loading}
              aria-label="Send"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500 text-white shadow-md shadow-indigo-500/20 transition hover:bg-indigo-600 disabled:opacity-40"
            >
              <Send size={17} className="-ml-0.5" />
            </button>
          </div>
          <p className="mt-2 px-1 text-[10px] text-slate-400">
            Enter to send. AI can make mistakes, so check important answers.
          </p>
        </div>
      </div>
    </div>
  );
}

export default AIPage;