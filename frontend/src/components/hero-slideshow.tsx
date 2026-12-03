"use client";

/**
 * HeroSlideshow — full-width agricultural photography slideshow.
 * - CSS crossfade transitions
 * - Auto-advance every 5.5 s, pauses on hover / focus
 * - Ken-Burns slow zoom on active slide
 * - Prev / next arrows + dot indicators
 * - Keyboard navigation (← →)
 * - ARIA live region for screen readers
 * - Full prefers-reduced-motion support
 *
 * Performance notes:
 * - Slide 0 is loaded with priority (above the fold / LCP candidate).
 * - Slides 1+ are only mounted after the previous slide has been shown,
 *   preventing browsers from eagerly downloading every image up front.
 * - Non-priority slides use loading="lazy" once mounted.
 */

import { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import Link from "next/link";

export interface Slide {
  id: string;
  src: string;
  alt: string;
}

interface HeroSlideshowProps {
  slides: Slide[];
  interval?: number;
}

const TRANSITION_MS = 800;

function getReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Append width + quality params to Unsplash URLs that don't already have them. */
function optimizeSrc(src: string): string {
  try {
    const url = new URL(src);
    if (
      url.hostname === "images.unsplash.com" ||
      url.hostname === "plus.unsplash.com"
    ) {
      if (!url.searchParams.has("w")) url.searchParams.set("w", "1600");
      if (!url.searchParams.has("q")) url.searchParams.set("q", "80");
      if (!url.searchParams.has("fit")) url.searchParams.set("fit", "crop");
      if (!url.searchParams.has("auto")) url.searchParams.set("auto", "format");
      return url.toString();
    }
  } catch {
    /* non-URL — return as-is */
  }
  return src;
}

export function HeroSlideshow({ slides, interval = 5500 }: HeroSlideshowProps) {
  const [current, setCurrent] = useState(0);
  const [transitioning, setTransitioning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reducedMotion] = useState<boolean>(getReducedMotion);

  // Track which slide indices have been shown at least once so we only
  // mount (and therefore download) their <Image> after they're needed.
  const [mounted, setMounted] = useState<Set<number>>(() => new Set([0]));

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const goTo = useCallback(
    (index: number) => {
      if (transitioning || index === current) return;
      // Pre-mount the target slide just before we start navigating to it
      setMounted((prev) => {
        if (prev.has(index)) return prev;
        const next = new Set(prev);
        next.add(index);
        return next;
      });
      setTransitioning(true);
      setCurrent(index);
      setTimeout(() => setTransitioning(false), reducedMotion ? 0 : TRANSITION_MS);
    },
    [current, transitioning, reducedMotion],
  );

  const next = useCallback(
    () => goTo((current + 1) % slides.length),
    [current, goTo, slides.length],
  );
  const prev = useCallback(
    () => goTo((current - 1 + slides.length) % slides.length),
    [current, goTo, slides.length],
  );

  // Auto-advance timer
  useEffect(() => {
    if (reducedMotion || paused) return;
    timerRef.current = setTimeout(next, interval);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [current, paused, reducedMotion, next, interval]);

  // Pre-fetch the next slide image slightly before the timer fires
  useEffect(() => {
    if (reducedMotion || paused || slides.length <= 1) return;
    const nextIndex = (current + 1) % slides.length;
    // Pre-mount the next slide 1 second before the transition
    const preload = setTimeout(() => {
      setMounted((prev) => {
        if (prev.has(nextIndex)) return prev;
        const next = new Set(prev);
        next.add(nextIndex);
        return next;
      });
    }, Math.max(0, interval - 1000));
    return () => clearTimeout(preload);
  }, [current, paused, reducedMotion, interval, slides.length]);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      next();
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      prev();
    }
  }

  return (
    <section
      className="relative h-[90vh] min-h-[560px] max-h-[860px] overflow-hidden bg-deep-navy"
      aria-label="AgroConnect hero"
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={handleKeyDown}
    >
      {/* Screen-reader slide announcement */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {`Slide ${current + 1} of ${slides.length}`}
      </div>

      {/* ── Slide images ─────────────────────────────────────────────── */}
      {slides.map((s, i) => {
        const isCurrent = i === current;
        const isFirst = i === 0;

        // Don't mount slides that haven't been needed yet — this prevents
        // the browser from downloading images for slides 1 and 2 on page load.
        if (!mounted.has(i)) {
          return (
            <div
              key={s.id}
              aria-hidden="true"
              className="absolute inset-0 z-0"
              style={{ opacity: 0, pointerEvents: "none" }}
            />
          );
        }

        return (
          <div
            key={s.id}
            aria-hidden={!isCurrent}
            className={["absolute inset-0", isCurrent ? "z-10" : "z-0"].join(" ")}
            style={{
              opacity: isCurrent ? 1 : 0,
              transition:
                reducedMotion ? "none" : `opacity ${TRANSITION_MS}ms ease-in-out`,
              pointerEvents: isCurrent ? "auto" : "none",
            }}
          >
            <Image
              src={optimizeSrc(s.src)}
              alt={s.alt}
              fill
              sizes="100vw"
              className={[
                "object-cover object-center",
                !reducedMotion && isCurrent ? "animate-ken-burns" : "",
              ].join(" ")}
              // Slide 0 is above the fold and an LCP candidate — prioritise it.
              // All other slides are off-screen when first mounted.
              priority={isFirst}
              loading={isFirst ? undefined : "lazy"}
            />
          </div>
        );
      })}

      {/* ── Overlay gradient — keeps text readable over all images ───── */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-20"
        style={{
          background:
            "linear-gradient(to right, rgba(24,50,75,0.9) 0%, rgba(24,50,75,0.7) 50%, rgba(24,50,75,0.38) 100%)",
        }}
      />
      {/* Bottom vignette behind dot indicators */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 z-20 h-40"
        style={{
          background: "linear-gradient(to top, rgba(24,50,75,0.75), transparent)",
        }}
      />

      {/* ── Hero text ─────────────────────────────────────────────────── */}
      <div className="absolute inset-0 z-30 flex items-center">
        <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="max-w-2xl">
            <h1 className="font-heading text-4xl font-extrabold leading-[1.08] tracking-tight text-white [text-shadow:0_2px_4px_rgba(0,0,0,0.65),0_8px_28px_rgba(0,0,0,0.45)] sm:text-5xl lg:text-6xl">
              Connecting Farmers to{" "}
              <span className="text-fresh-green">Better Market Opportunities.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base font-medium leading-7 text-white/95 [text-shadow:0_1px_3px_rgba(0,0,0,0.7),0_4px_18px_rgba(0,0,0,0.4)] sm:text-lg sm:leading-8">
              AgroConnect brings farmers, buyers, cooperatives and transporters
              together in one trusted agricultural marketplace.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/marketplace"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-agro-green px-7 py-3.5 text-sm font-bold text-white shadow-lg transition-colors hover:bg-fresh-green hover:text-deep-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2"
              >
                Explore Marketplace
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center justify-center rounded-full border-2 border-white/60 bg-white/10 px-7 py-3.5 text-sm font-bold text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-deep-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2"
              >
                Join AgroConnect
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* ── Prev / Next arrows ────────────────────────────────────────── */}
      <div className="absolute inset-y-0 left-0 z-30 hidden items-center pl-4 sm:flex">
        <button
          type="button"
          onClick={prev}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur-sm transition-colors hover:bg-black/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          aria-label="Previous slide"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
      </div>
      <div className="absolute inset-y-0 right-0 z-30 hidden items-center pr-4 sm:flex">
        <button
          type="button"
          onClick={next}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur-sm transition-colors hover:bg-black/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          aria-label="Next slide"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      </div>

      {/* ── Dot indicators ────────────────────────────────────────────── */}
      <div
        className="absolute bottom-5 left-0 right-0 z-30 flex items-center justify-center gap-2.5"
        role="tablist"
        aria-label="Slide navigation"
      >
        {slides.map((s, i) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={i === current}
            aria-label={`Slide ${i + 1}`}
            onClick={() => goTo(i)}
            className={[
              "h-2 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-1",
              i === current
                ? "w-8 bg-white"
                : "w-2 bg-white/45 hover:bg-white/70",
            ].join(" ")}
          />
        ))}
      </div>
    </section>
  );
}
