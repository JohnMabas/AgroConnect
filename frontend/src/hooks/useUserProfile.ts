"use client";

import { useEffect, useState } from "react";
import { profileApi, mediaUrl } from "@/lib/api";

/**
 * Fetches the authenticated user's profile image URL from `/profiles/me`.
 *
 * Returns `undefined` while loading, `null` when no image is set, and the
 * resolved absolute URL when an image exists.
 *
 * Re-fetches whenever the token changes so the avatar updates immediately
 * after the user changes their profile picture and returns to the dashboard.
 */
export function useUserProfile(token: string | null): string | null | undefined {
  // undefined = loading, null = no image, string = image URL
  const [profileImageUrl, setProfileImageUrl] = useState<string | null | undefined>(
    undefined,
  );

  useEffect(() => {
    if (!token) {
      setProfileImageUrl(null);
      return;
    }

    let cancelled = false;

    async function load() {
      try {
        const res = await profileApi.getMe(token!);
        if (cancelled) return;
        const rawUrl = res.data.profile.profile_image_url;
        setProfileImageUrl(mediaUrl(rawUrl) ?? null);
      } catch {
        // Profile may not exist yet (new users) — treat as no image
        if (!cancelled) setProfileImageUrl(null);
      }
    }

    setProfileImageUrl(undefined); // reset to loading when token changes
    void load();

    return () => {
      cancelled = true;
    };
  }, [token]);

  return profileImageUrl;
}
