"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "@/lib/session";
import { UserAvatar } from "./user-avatar";
import type { SafeUser } from "@/lib/api";

/** Map role identifiers to human-readable labels. */
const ROLE_LABELS: Record<string, string> = {
  admin: "Administrator",
  farmer: "Farmer",
  buyer: "Buyer",
  cooperative: "Cooperative",
  transporter: "Transporter",
  cooperative_agent: "Cooperative Agent",
};

/** Returns the most prominent role label for the user. */
function primaryRoleLabel(roles: string[]): string {
  const priority = [
    "admin",
    "cooperative_agent",
    "cooperative",
    "farmer",
    "transporter",
    "buyer",
  ];
  const found = priority.find((r) => roles.includes(r));
  return found ? (ROLE_LABELS[found] ?? found) : "User";
}

/**
 * Returns the edit-profile path appropriate for the user's primary role.
 * Most roles land on /profile; role-specific profile pages are linked
 * as "Role Profile" in the dropdown.
 */
function roleProfileLink(
  roles: string[],
): { href: string; label: string } | null {
  if (roles.includes("farmer"))
    return { href: "/farmer/profile", label: "Farmer Profile" };
  if (roles.includes("buyer"))
    return { href: "/buyer/profile", label: "Buyer Profile" };
  if (roles.includes("transporter"))
    return { href: "/transporter/profile", label: "Transport Profile" };
  return null;
}

export interface UserAvatarDropdownProps {
  user: SafeUser;
  /** Resolved profile image URL — pass `undefined` while loading or when unavailable. */
  profileImageUrl?: string | null;
  /** Called after sign-out is initiated (before the redirect completes). */
  onSignOut?: () => void;
}

/**
 * Avatar button in the dashboard top bar.
 *
 * Clicking it opens a small dropdown with the user's name, role, navigation
 * shortcuts and a sign-out button. The dropdown closes on outside-click or
 * keyboard Escape.
 */
export function UserAvatarDropdown({
  user,
  profileImageUrl,
  onSignOut,
}: UserAvatarDropdownProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const displayName =
    user.display_name ?? user.email ?? user.phone_number ?? "User";

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open]);

  async function handleSignOut() {
    setLoggingOut(true);
    setOpen(false);
    onSignOut?.();
    await signOut();
    router.replace("/login");
  }

  const roleLink = roleProfileLink(user.roles);
  const roleLabel = primaryRoleLabel(user.roles);

  return (
    <div ref={containerRef} className="relative">
      {/* Avatar trigger button */}
      <button
        type="button"
        aria-label="Open profile menu"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((v) => !v)}
        className="relative flex items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-agro-green/50 focus-visible:ring-offset-1"
      >
        <UserAvatar
          imageUrl={profileImageUrl ?? undefined}
          name={displayName}
          size={38}
        />
        {/* Loading shimmer overlay while profile image is fetching */}
        {profileImageUrl === undefined && (
          <span className="absolute inset-0 animate-pulse rounded-full bg-deep-navy/8" />
        )}
      </button>

      {/* Dropdown panel */}
      {open && (
        <div
          role="menu"
          aria-label="Profile menu"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-56 origin-top-right rounded-2xl border border-deep-navy/10 bg-white py-1.5 shadow-lg ring-1 ring-deep-navy/5"
        >
          {/* Identity header */}
          <div className="flex items-center gap-3 px-4 pb-2.5 pt-2">
            <UserAvatar
              imageUrl={profileImageUrl ?? undefined}
              name={displayName}
              size={34}
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-deep-navy leading-snug">
                {displayName}
              </p>
              <p className="text-xs text-deep-navy/50 leading-snug">{roleLabel}</p>
            </div>
          </div>

          <div className="mx-3 my-1 border-t border-deep-navy/8" />

          {/* Navigation items */}
          <nav className="py-0.5">
            <DropdownLink href="/profile" onClick={() => setOpen(false)}>
              <PersonIcon />
              View Profile
            </DropdownLink>

            {roleLink && (
              <DropdownLink href={roleLink.href} onClick={() => setOpen(false)}>
                <EditIcon />
                {roleLink.label}
              </DropdownLink>
            )}

            <DropdownLink href="/settings/notifications" onClick={() => setOpen(false)}>
              <BellIcon />
              Notification Settings
            </DropdownLink>
          </nav>

          <div className="mx-3 my-1 border-t border-deep-navy/8" />

          {/* Sign out */}
          <div className="py-0.5">
            <button
              type="button"
              role="menuitem"
              onClick={handleSignOut}
              disabled={loggingOut}
              className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60"
            >
              <SignOutIcon />
              {loggingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Dropdown link helper ──────────────────────────────────────────────────────

function DropdownLink({
  href,
  onClick,
  children,
}: {
  href: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      onClick={onClick}
      className="flex items-center gap-2.5 px-4 py-2 text-sm font-medium text-deep-navy/75 transition-colors hover:bg-agro-green/8 hover:text-agro-green"
    >
      {children}
    </Link>
  );
}

// ─── Inline SVG icons ──────────────────────────────────────────────────────────

function PersonIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className="h-4 w-4 shrink-0 text-deep-navy/40"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className="h-4 w-4 shrink-0 text-deep-navy/40"
      aria-hidden="true"
    >
      <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className="h-4 w-4 shrink-0 text-deep-navy/40"
      aria-hidden="true"
    >
      <path d="M10 2a6 6 0 00-6 6v3.586l-1.707 1.707A1 1 0 003 15h14a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6z" />
      <path d="M7.17 17a3 3 0 005.66 0H7.17z" />
    </svg>
  );
}

function SignOutIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M3 3a1 1 0 00-1 1v12a1 1 0 001 1h8a1 1 0 100-2H4V5h7a1 1 0 100-2H3zm11.293 4.293a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 01-1.414-1.414L15.586 12H9a1 1 0 110-2h6.586l-1.293-1.293a1 1 0 010-1.414z"
        clipRule="evenodd"
      />
    </svg>
  );
}
