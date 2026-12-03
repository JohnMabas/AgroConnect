"use client";

import { useEffect, useRef, useState } from "react";

interface VoiceInputProps {
  onTranscript: (text: string) => void;
  disabled?: boolean;
}

// Use unknown + casting to avoid depending on the Speech Recognition DOM types
// which are not included in every TypeScript lib config.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRecognition = any;

function getSpeechRecognitionCtor(): (new () => AnyRecognition) | null {
  if (typeof window === "undefined") return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function VoiceInput({ onTranscript, disabled }: VoiceInputProps) {
  const [supported, setSupported] = useState(false);
  const [recording, setRecording] = useState(false);
  const [permissionError, setPermissionError] = useState(false);
  const recognitionRef = useRef<AnyRecognition>(null);

  useEffect(() => {
    setSupported(getSpeechRecognitionCtor() !== null);
  }, []);

  if (!supported) return null;

  function toggle() {
    if (recording) {
      recognitionRef.current?.stop();
      setRecording(false);
      return;
    }

    setPermissionError(false);
    const SR = getSpeechRecognitionCtor();
    if (!SR) return;

    const recognition = new SR();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-NG";

    recognition.onresult = (event: AnyRecognition) => {
      const transcript = (event.results[0]?.[0]?.transcript as string) ?? "";
      if (transcript.trim()) {
        onTranscript(transcript);
      }
    };

    recognition.onerror = (event: AnyRecognition) => {
      const errorCode = event.error as string;
      if (errorCode === "not-allowed" || errorCode === "service-not-allowed") {
        setPermissionError(true);
      }
      setRecording(false);
    };

    recognition.onend = () => {
      setRecording(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setRecording(true);
  }

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={toggle}
        disabled={disabled}
        title={recording ? "Stop recording" : "Speak your question"}
        aria-label={recording ? "Stop recording" : "Speak your question"}
        className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
          recording
            ? "animate-pulse border-red-300 bg-red-50 text-red-600"
            : "border-deep-navy/12 text-deep-navy/55 hover:border-agro-green/30 hover:text-agro-green"
        } disabled:pointer-events-none disabled:opacity-40`}
      >
        <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
          <path d="M12 2a3 3 0 013 3v7a3 3 0 01-6 0V5a3 3 0 013-3z" />
          <path d="M19 10a1 1 0 10-2 0 5 5 0 01-10 0 1 1 0 10-2 0 7 7 0 006 6.93V19H9a1 1 0 100 2h6a1 1 0 100-2h-2v-2.07A7 7 0 0019 10z" />
        </svg>
      </button>
      {permissionError && (
        <p className="mt-1 text-[9px] text-red-500">Mic access denied</p>
      )}
    </div>
  );
}
