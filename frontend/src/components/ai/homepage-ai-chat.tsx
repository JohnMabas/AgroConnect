"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { publicAiApi } from "@/lib/api";
import { VoiceInput } from "./voice-input";
import { TTSButton } from "./tts-button";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  error?: boolean;
}

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Hello! I'm AgroConnect AI. I can help you understand how AgroConnect works and answer your agricultural questions. What would you like to know today?",
};

const SUGGESTED_QUESTIONS = [
  "What is AgroConnect?",
  "How can I register as a farmer?",
  "How can I sell my farm produce?",
  "How can buyers find farmers?",
  "How do cooperatives work?",
  "How do I improve my crop yield?",
  "What is the best way to store harvested produce?",
];

function SparkleIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      className={className}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z"
      />
    </svg>
  );
}

function LoadingDots() {
  return (
    <div className="flex items-center gap-1 px-4 py-3" aria-label="Loading response">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-2 w-2 rounded-full bg-deep-navy/30"
          style={{ animation: `bounce 1s ease-in-out ${i * 0.15}s infinite` }}
        />
      ))}
      <style>{`
        @keyframes bounce {
          0%, 100% { transform: translateY(0); opacity: 0.4; }
          50% { transform: translateY(-4px); opacity: 1; }
        }
      `}</style>
    </div>
  );
}

export function HomepageAIChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Scroll to bottom when messages change
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, loading]);

  // Keyboard: Escape closes
  useEffect(() => {
    if (!isOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setIsOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const hasUserMessages = messages.some((m) => m.role === "user");

  const sendMessage = useCallback(
    async (text: string) => {
      const userInput = text.trim();
      if (!userInput || loading) return;

      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: "user",
        content: userInput,
      };

      setMessages((prev) => [...prev, userMsg]);
      setInput("");
      setLoading(true);
      setError("");

      try {
        const res = await publicAiApi.chat({ message: userInput });
        const assistantMsg: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: res.data.reply,
        };
        setMessages((prev) => [...prev, assistantMsg]);
      } catch {
        const errMsg: ChatMessage = {
          id: `error-${Date.now()}`,
          role: "assistant",
          content: "Sorry, I couldn't get a response right now. Please try again.",
          error: true,
        };
        setMessages((prev) => [...prev, errMsg]);
        setError("Failed to get response.");
      } finally {
        setLoading(false);
      }
    },
    [loading],
  );

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  }

  function clearChat() {
    setMessages([WELCOME_MESSAGE]);
    setInput("");
    setError("");
    inputRef.current?.focus();
  }

  return (
    <>
      {/* Floating button */}
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        aria-label={isOpen ? "Close AI chat" : "Open AgroConnect AI chat"}
        aria-expanded={isOpen}
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-agro-green px-4 py-3 text-sm font-bold text-white shadow-lg transition-all duration-200 hover:bg-deep-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-agro-green focus-visible:ring-offset-2"
      >
        <SparkleIcon
          className={`h-5 w-5 ${!isOpen ? "animate-pulse" : ""}`}
        />
        <span className="hidden sm:inline">Ask AgroConnect AI</span>
      </button>

      {/* Chat window */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="AgroConnect AI chat"
          aria-modal="true"
          className="fixed bottom-24 right-6 z-50 flex h-[520px] max-h-[calc(100vh-10rem)] w-96 max-w-[calc(100vw-3rem)] flex-col overflow-hidden rounded-2xl border border-deep-navy/8 bg-white shadow-2xl"
          style={{ animation: "slideUp 0.2s ease-out" }}
        >
          <style>{`
            @keyframes slideUp {
              from { opacity: 0; transform: translateY(16px); }
              to   { opacity: 1; transform: translateY(0); }
            }
            @media (prefers-reduced-motion: reduce) {
              @keyframes slideUp { from { opacity: 0; } to { opacity: 1; } }
            }
          `}</style>

          {/* Header */}
          <div className="flex items-center gap-3 bg-agro-green px-4 py-3 text-white">
            <SparkleIcon className="h-5 w-5 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="font-bold leading-none">AgroConnect AI</p>
              <p className="text-xs text-white/70">Agricultural assistant</p>
            </div>
            <button
              type="button"
              onClick={clearChat}
              title="Start new chat"
              aria-label="Start new chat"
              className="flex h-7 w-7 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/20 hover:text-white"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              title="Close"
              aria-label="Close chat"
              className="flex h-7 w-7 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/20 hover:text-white"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-soft-bg/30 px-4 py-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`group relative max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "rounded-br-sm bg-agro-green text-white"
                      : msg.error
                      ? "rounded-bl-sm border border-red-200 bg-red-50 text-red-700"
                      : "rounded-bl-sm border border-deep-navy/8 bg-white text-deep-navy"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  {msg.role === "assistant" && !msg.error && (
                    <div className="mt-1 flex justify-end opacity-0 transition-opacity group-hover:opacity-100">
                      <TTSButton text={msg.content} />
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Loading dots */}
            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-sm border border-deep-navy/8 bg-white">
                  <LoadingDots />
                </div>
              </div>
            )}

            {/* Suggested questions — shown only before first user message */}
            {!hasUserMessages && !loading && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    className="rounded-full border border-agro-green/20 bg-white px-3 py-1.5 text-xs text-agro-green transition-colors hover:bg-agro-green/8"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Error banner */}
          {error && (
            <p role="alert" className="bg-red-50 px-4 py-1 text-xs text-red-600">
              {error}
            </p>
          )}

          {/* Input area */}
          <div className="flex items-end gap-2 border-t border-deep-navy/8 bg-white px-3 py-3">
            <textarea
              ref={inputRef}
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask a question…"
              disabled={loading}
              aria-label="Chat message input"
              className="flex-1 resize-none rounded-xl border border-deep-navy/12 bg-soft-bg/50 px-3 py-2 text-sm text-deep-navy placeholder:text-deep-navy/35 focus:border-agro-green/40 focus:outline-none disabled:opacity-60"
            />
            <VoiceInput
              onTranscript={(text) => setInput((prev) => prev + text)}
              disabled={loading}
            />
            <button
              type="button"
              onClick={() => void sendMessage(input)}
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-agro-green text-white transition-colors hover:bg-deep-navy disabled:opacity-40"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden>
                <path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z" />
              </svg>
            </button>
          </div>

          {/* Footer note */}
          <p className="bg-white px-4 pb-2 text-center text-[10px] text-deep-navy/35">
            AI responses are for guidance only. Always verify agricultural advice with local experts.
          </p>
        </div>
      )}
    </>
  );
}
