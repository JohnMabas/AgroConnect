"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Consent = {
  necessary: true;
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
  timestamp: string;
  version: string;
};

const KEY = "agroconnect_cookie_consent_v1";
const VERSION = "2026-12-11";

function readConsent(): Consent | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Consent;
    if (parsed.version !== VERSION || parsed.necessary !== true) return null;
    return parsed;
  } catch { return null; }
}

function writeConsent(consent: Omit<Consent, "necessary" | "timestamp" | "version">) {
  const value: Consent = { necessary: true, ...consent, timestamp: new Date().toISOString(), version: VERSION };
  localStorage.setItem(KEY, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent("cookie-consent-changed", { detail: value }));
  return value;
}

export function CookieConsentBanner() {
  const [open, setOpen] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [functional, setFunctional] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    const existing = readConsent();
    if (!existing) setOpen(true);
    const onOpen = () => { const c = readConsent(); setFunctional(!!c?.functional); setAnalytics(!!c?.analytics); setMarketing(!!c?.marketing); setCustomize(true); setOpen(true); };
    window.addEventListener("open-cookie-settings", onOpen as EventListener);
    return () => window.removeEventListener("open-cookie-settings", onOpen as EventListener);
  }, []);

  if (!open) return null;

  const save = (c: { functional: boolean; analytics: boolean; marketing: boolean }) => { writeConsent(c); setOpen(false); setCustomize(false); };

  return (
    <div className="fixed inset-x-0 bottom-0 z-[100] border-t border-[#18324B]/10 bg-white/95 p-4 shadow-2xl backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-col gap-4">
        <div>
          <p className="font-heading text-sm font-bold text-[#18324B]">Cookie preferences</p>
          <p className="mt-1 text-sm text-[#18324B]/75">
            AgroConnect uses cookies to keep your account secure, improve your experience, and understand how our platform is used. You can accept all cookies, reject optional cookies, or customize your preferences.{" "}
            <Link href="/cookie-policy" className="font-semibold text-[#176B45] underline">Cookie Policy</Link>
          </p>
        </div>
        {customize && (
          <div className="grid gap-3 rounded-xl bg-[#F5F7F2] p-4 text-sm text-[#18324B] sm:grid-cols-2">
            <label className="flex items-start gap-3"><input type="checkbox" checked disabled className="mt-1" /><span><span className="font-semibold">Strictly necessary</span> <span className="ml-2 rounded bg-[#176B45]/10 px-2 py-0.5 text-xs text-[#176B45]">Always active</span><br /><span className="text-[#18324B]/70">Authentication, security, session management, and consent storage.</span></span></label>
            <label className="flex items-start gap-3"><input type="checkbox" checked={functional} onChange={(e)=>setFunctional(e.target.checked)} className="mt-1" /><span><span className="font-semibold">Functional</span><br /><span className="text-[#18324B]/70">Remember non-sensitive preferences and interface settings.</span></span></label>
            <label className="flex items-start gap-3"><input type="checkbox" checked={analytics} onChange={(e)=>setAnalytics(e.target.checked)} className="mt-1" /><span><span className="font-semibold">Analytics</span><br /><span className="text-[#18324B]/70">Help us understand usage and improve AgroConnect (loads only with consent).</span></span></label>
            <label className="flex items-start gap-3"><input type="checkbox" checked={marketing} onChange={(e)=>setMarketing(e.target.checked)} className="mt-1" /><span><span className="font-semibold">Marketing</span><br /><span className="text-[#18324B]/70">Advertising/campaign measurement (not loaded before consent).</span></span></label>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button onClick={() => save({ functional: true, analytics: true, marketing: true })} className="rounded-full bg-[#176B45] px-4 py-2 text-sm font-semibold text-white hover:bg-[#18324B]">Accept All</button>
          <button onClick={() => save({ functional: false, analytics: false, marketing: false })} className="rounded-full border border-[#18324B]/20 px-4 py-2 text-sm font-semibold text-[#18324B] hover:bg-[#F5F7F2]">Reject Optional</button>
          {!customize ? (
            <button onClick={() => setCustomize(true)} className="rounded-full border border-[#176B45]/30 px-4 py-2 text-sm font-semibold text-[#176B45] hover:bg-[#176B45]/5">Customize</button>
          ) : (
            <button onClick={() => save({ functional, analytics, marketing })} className="rounded-full border border-[#176B45]/30 px-4 py-2 text-sm font-semibold text-[#176B45] hover:bg-[#176B45]/5">Save My Preferences</button>
          )}
        </div>
      </div>
    </div>
  );
}
