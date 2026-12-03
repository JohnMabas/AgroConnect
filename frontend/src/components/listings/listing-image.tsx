"use client";

import Image from "next/image";
import { createElement, useState } from "react";
import { cardImageUrl, detailImageUrl, isCloudinaryUrl } from "@/lib/cloudinary";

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

/** Presentation context drives the transform width and crop behaviour. */
export type ListingImageVariant = "card" | "detail" | "thumbnail";

interface ListingImageProps {
  src: string | undefined;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
  placeholder?: string;
  sizes?: string;
  priority?: boolean;
  /** Controls Cloudinary transformation width. Defaults to "card" (640 w). */
  variant?: ListingImageVariant;
}

function transformSrc(src: string, variant: ListingImageVariant): string {
  if (!isCloudinaryUrl(src)) return src;
  switch (variant) {
    case "detail":
      return detailImageUrl(src) ?? src;
    case "thumbnail":
      return cardImageUrl(src) ?? src; // 640 w is fine for 64 px thumbnails too
    case "card":
    default:
      return cardImageUrl(src) ?? src;
  }
}

export function ListingImage({
  src,
  alt,
  className,
  loading,
  placeholder = "🌾",
  sizes = "(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw",
  priority,
  variant = "card",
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

  const resolved = transformSrc(src, variant);

  if (!isOptimizableImageUrl(resolved)) {
    return createElement("img", {
      src: resolved,
      alt,
      className,
      loading,
      onError: () => setFailed(true),
    });
  }

  return (
    <Image
      src={resolved}
      alt={alt}
      width={variant === "detail" ? 1200 : variant === "thumbnail" ? 320 : 640}
      height={variant === "detail" ? 900 : variant === "thumbnail" ? 240 : 480}
      sizes={sizes}
      className={className}
      loading={loading}
      priority={priority}
      onError={() => setFailed(true)}
    />
  );
}
