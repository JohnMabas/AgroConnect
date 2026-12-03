"use client";

import { useEffect, useRef, useState } from "react";

interface TTSButtonProps {
  text: string;
  disabled?: boolean;
}

export function TTSButton({ text, disabled }: TTSButtonProps) {
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      setSupported(true);
    }
    return () => {
      // Cancel any ongoing speech when unmounted
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!supported) return null;

  function toggle() {
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-NG";

    // Pick the best available English voice
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find(
      (v) => v.lang.startsWith("en") && v.localService,
    ) ?? voices.find((v) => v.lang.startsWith("en")) ?? null;
    if (preferred) utterance.voice = preferred;

    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={disabled}
      title={speaking ? "Stop reading" : "Listen to this response"}
      aria-label={speaking ? "Stop reading" : "Listen to this response"}
      className="flex h-6 w-6 items-center justify-center rounded-full text-deep-navy/35 transition-colors hover:text-agro-green disabled:pointer-events-none disabled:opacity-40"
    >
      {speaking ? (
        // Stop icon
        <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5" aria-hidden>
          <rect x="6" y="6" width="12" height="12" rx="1" />
        </svg>
      ) : (
        // Speaker icon
        <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5" aria-hidden>
          <path d="M11.553 3.064A.75.75 0 0112 3.75v16.5a.75.75 0 01-1.255.555L5.46 16H3a1 1 0 01-1-1V9a1 1 0 011-1h2.46l5.285-4.805a.75.75 0 01.808-.131zM15.5 8.636a.75.75 0 011.06-.076 7.5 7.5 0 010 10.88.75.75 0 01-.984-1.136 6 6 0 000-8.608.75.75 0 01-.076-1.06z" />
        </svg>
      )}
    </button>
  );
}
