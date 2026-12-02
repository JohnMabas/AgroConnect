"use client";

import Image from "next/image";
import { createElement, useState } from "react";

const OPTIMIZABLE_HOSTS = new Set([
  "res.cloudinary.com",
  "images.unsplash.com",
  "plus.unsplash.com",
  "images.pexels.com",
  "cdn.pixabay.com",
  "i.pinimg.com",
]);

function isOptimizableImageUrl(src: string): boolean {
  if (src.startsWith("/")) return true;
  if (!/^https?:\/\//i.test(src)) return false;

  try {
    const url = new URL(src);
    return OPTIMIZABLE_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

interface ListingImageProps {
  src: string | undefined;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
  placeholder?: string;
  sizes?: string;
  priority?: boolean;
}

export function ListingImage({
  src,
  alt,
  className,
  loading,
  placeholder = "🌾",
  sizes = "100vw",
  priority,
}: ListingImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <span
        className="flex h-full w-full items-center justify-center bg-soft-bg text-3xl"
        role="img"
        aria-label={`${alt || "Photo"} unavailable`}
      >
        {placeholder}
      </span>
    );
  }

  if (!isOptimizableImageUrl(src)) {
    return createElement("img", {
      src,
      alt,
      className,
      loading,
      onError: () => setFailed(true),
    });
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={800}
      height={600}
      sizes={sizes}
      className={className}
      loading={loading}
      priority={priority}
      onError={() => setFailed(true)}
    />
  );
}
