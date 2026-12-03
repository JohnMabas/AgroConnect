"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { aiApi, type AIMessageData } from "@/lib/api";

interface DashboardAIAssistantProps {
  token: string;
  userRole: string;
  initialPrompt?: string;
  context?: Record<string, string>;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  error?: boolean;
}

const ROLE_SUGGESTIONS: Record<string, string[]> = {
  farmer: [
    "How do I create a produce listing?",
    "How do I manage my inventory?",
    "What should I do when a buyer sends an offer?",
    "How do I track my delivery?",
    "How do cooperatives help farmers?",
  ],
  buyer: [
    "How do I find available produce?",
    "How do I make an offer to a farmer?",
    "How do I place an order?",
    "How do I track my delivery?",
    "How does payment work?",
  ],
  cooperative: [
    "How do I manage cooperative members?",
    "How do cooperative agents work?",
    "How do I review farmer applications?",
    "What is farmer consent?",
  ],
  transporter: [
    "How do I accept a delivery assignment?",
    "How do I update delivery status?",
    "What do I do when I pick up produce?",
    "How do I mark a delivery as completed?",
  ],
  admin: [
    "How do I approve a cooperative?",
    "How do I review a transporter?",
    "How do I manage integrity alerts?",
  ],
};

function roleLabel(role: string): string {
  const labels: Record<string, string> = {
    farmer: "Farmer",
    buyer: "Buyer",
    cooperative: "Cooperative",
    transporter: "Transporter",
    admin: "Admin",
    cooperative_agent: "Agent",
  };
  return labels[role] ?? "User";
}

function welcomeMessage(role: string): string {
  const messages: Record<string, string> = {
    farmer:
      "Hello! I'm your AgroConnect AI Assistant. I can help you manage your listings, understand offers and orders, and answer your agricultural questions. How can I help you today?",
    buyer:
      "Hello! I'm your AgroConnect AI Assistant. I can help you find produce, understand the marketplace, and guide you through orders and payments. What would you like to know?",
    cooperative:
      "Hello! I'm your AgroConnect AI Assistant. I can help you manage your cooperative, members, agents, and understand farmer activities. How can I assist you?",
    transporter:
      "Hello! I'm your AgroConnect AI Assistant. I can help you understand your delivery assignments, status updates, and how the platform works. What do you need help with?",
    admin:
      "Hello! I'm your AgroConnect AI Assistant. I can help you understand platform management, cooperatives, transporters, and operations. How can I help?",
    cooperative_agent:
      "Hello! I'm your AgroConnect AI Assistant. I can help you understand your assignments and farmer support activities. How can I assist you today?",
  };
  return (
    messages[role] ??
    "Hello! I'm your AgroConnect AI Assistant. How can I help you today?"
  );
}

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
          style={{ animation: `dashAIBounce 1s ease-in-out ${i * 0.15}s infinite` }}
        />
      ))}
      <style>{`
        @keyframes dashAIBounce {
          0%, 100% { transform: translateY(0); opacity: 0.4; }
          50% { transform: translateY(-4px); opacity: 1; }
        }
      `}</style>
    </div>
  );
}

export function DashboardAIAssistant({
  token,
  userRole,
  initialPrompt,
  context,
}: DashboardAIAssistantProps) {
  const initialMessage: ChatMessage = {
    id: "welcome",
    role: "assistant",
    content: welcomeMessage(userRole),
  };

  const [messages, setMessages] = useState<ChatMessage[]>([initialMessage]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState(initialPrompt ?? "");
  const [loading, setLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const hasUserMessages = messages.some((m) => m.role === "user");
  const suggestions = ROLE_SUGGESTIONS[userRole] ?? ROLE_SUGGESTIONS.farmer;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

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

      try {
        let result: Awaited<ReturnType<typeof aiApi.chat>>["data"];

        if (conversationId === null) {
          const res = await aiApi.chat(token, {
            message: userInput,
            context: context as Record<string, string> | undefined,
          });
          result = res.data;
          setConversationId(result.conversation.id);
        } else {
          const res = await aiApi.continueChat(token, conversationId, {
            message: userInput,
            context: context as Record<string, string> | undefined,
          });
          result = res.data;
        }

        const assistantMsg: ChatMessage = {
          id: result.assistant_message.id,
          role: "assistant",
          content: result.assistant_message.content,
        };
        setMessages((prev) => [...prev, assistantMsg]);
      } catch {
        const errMsg: ChatMessage = {
          id: `error-${Date.now()}`,
          role: "assistant",
          content:
            "Sorry, I couldn't get a response right now. Please check your connection and try again.",
          error: true,
        };
        setMessages((prev) => [...prev, errMsg]);
      } finally {
        setLoading(false);
      }
    },
    [loading, token, conversationId, context],
  );

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  }

  function clearChat() {
    setMessages([{ ...initialMessage, id: `welcome-${Date.now()}` }]);
    setConversationId(null);
    setInput("");
    inputRef.current?.focus();
  }

  return (
    <div className="flex h-[560px] flex-col overflow-hidden rounded-2xl border border-deep-navy/8 bg-white shadow-sm">
      {/* Header */}
      <div className="flex items-center gap-3 rounded-t-2xl bg-agro-green px-4 py-3 text-white">
        <SparkleIcon className="h-5 w-5 shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="font-bold leading-none">AgroConnect AI Assistant</p>
          <p className="text-xs text-white/70">Powered by agricultural knowledge</p>
        </div>
        <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-semibold text-white/90">
          {roleLabel(userRole)}
        </span>
        <button
          type="button"
          onClick={clearChat}
          title="Start new conversation"
          aria-label="Start new conversation"
          className="ml-1 flex h-7 w-7 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/20 hover:text-white"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            className="h-4 w-4"
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
            />
          </svg>
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                msg.role === "user"
                  ? "rounded-br-sm bg-agro-green text-white"
                  : msg.error
                    ? "rounded-bl-sm border border-red-200 bg-red-50 text-red-700"
                    : "rounded-bl-sm border border-deep-navy/8 bg-soft-bg text-deep-navy"
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.content}</p>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="rounded-2xl rounded-bl-sm border border-deep-navy/8 bg-soft-bg">
              <LoadingDots />
            </div>
          </div>
        )}

        {/* Suggested questions */}
        {!hasUserMessages && !loading && (
          <div className="flex flex-wrap gap-2 pt-1">
            {suggestions.map((q) => (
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

      {/* Input */}
      <div className="flex items-end gap-2 border-t border-deep-navy/8 px-3 py-3">
        <textarea
          ref={inputRef}
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a question…"
          disabled={loading}
          aria-label="Message input"
          className="flex-1 resize-none rounded-xl border border-deep-navy/12 bg-soft-bg/50 px-3 py-2 text-sm text-deep-navy placeholder:text-deep-navy/35 focus:border-agro-green/40 focus:outline-none disabled:opacity-60"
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

      <p className="bg-white px-4 pb-2.5 text-center text-[10px] text-deep-navy/35">
        AI responses are for guidance only. Always verify agricultural advice with local experts.
      </p>
    </div>
  );
}
