"use client";

import Image from "next/image";
import { useState } from "react";
import { initials } from "@/lib/messaging";

export interface UserAvatarProps {
  /** Resolved absolute URL for the profile image. Pass `undefined` to show the fallback. */
  imageUrl?: string | undefined;
  /** User display name used to generate initials. */
  name: string;
  /** Diameter in pixels. Defaults to 38. */
  size?: number;
  /** Extra Tailwind classes for the outer container. */
  className?: string;
}

/**
 * Circular user avatar.
 *
 * Priority order:
 *   1. Profile image (next/image)
 *   2. Two-character initials from the display name
 *   3. Generic person icon
 *
 * Never displays a broken image or empty space.
 */
export function UserAvatar({
  imageUrl,
  name,
  size = 38,
  className = "",
}: UserAvatarProps) {
  const [imgError, setImgError] = useState(false);

  const showImage = !!imageUrl && !imgError;
  const userInitials = name.trim() ? initials(name) : "";
  const showInitials = !showImage && !!userInitials;

  const baseStyle: React.CSSProperties = {
    width: size,
    height: size,
    minWidth: size,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "9999px",
    overflow: "hidden",
    flexShrink: 0,
    border: "1px solid rgba(24,50,75,0.15)",
    backgroundColor: "rgba(23,107,69,0.10)",
    boxShadow: "0 0 0 1px #fff",
    position: "relative",
  };

  if (showImage) {
    return (
      <span style={baseStyle} className={className} aria-hidden="true">
        <Image
          src={imageUrl}
          alt={name}
          width={size}
          height={size}
          style={{ objectFit: "cover", width: "100%", height: "100%" }}
          onError={() => setImgError(true)}
          unoptimized={
            imageUrl.startsWith("data:") || imageUrl.startsWith("blob:")
          }
        />
      </span>
    );
  }

  if (showInitials) {
    return (
      <span style={baseStyle} className={className} aria-hidden="true">
        <span
          style={{
            fontFamily: "var(--font-heading, sans-serif)",
            fontWeight: 800,
            fontSize: Math.round(size * 0.37),
            color: "#176b45",
            userSelect: "none",
            lineHeight: 1,
          }}
        >
          {userInitials}
        </span>
      </span>
    );
  }

  // Default: generic person icon
  return (
    <span style={baseStyle} className={className} aria-hidden="true">
      <svg
        viewBox="0 0 20 20"
        fill="rgba(23,107,69,0.70)"
        style={{
          width: Math.round(size * 0.5),
          height: Math.round(size * 0.5),
        }}
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z"
          clipRule="evenodd"
        />
      </svg>
    </span>
  );
}
