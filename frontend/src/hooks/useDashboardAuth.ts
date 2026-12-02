"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { type SafeUser } from "@/lib/api";
import {
  getAccessTokenClaims,
  loadSession,
  refreshSession,
  roleHome,
} from "@/lib/session";
import { useDashboardSession } from "@/components/dashboard/session-provider";

export interface DashboardAuthState {
  token: string | null;
  user: SafeUser | null;
  loading: boolean;
  error: string;
}

const REFRESH_LEEWAY_MS = 60_000;

/**
 * Standalone session loader used by the dashboard layout (and by pages that
 * render outside the dashboard). When a shared session provider is present,
 * `enabled` is false and this performs no network requests.
 */
function useStandaloneDashboardSession(enabled: boolean): DashboardAuthState {
  const router = useRouter();
  const [state, setState] = useState<DashboardAuthState>(() => ({
    token: null,
    user: null,
    loading: enabled,
    error: "",
  }));

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    async function init() {
      try {
        const session = await loadSession();
        if (cancelled) return;
        if (!session) {
          router.replace("/login");
          setState({ token: null, user: null, loading: false, error: "" });
          return;
        }
        setState({
          token: session.token,
          user: session.user,
          loading: false,
          error: "",
        });
      } catch (err) {
        if (cancelled) return;
        setState({
          token: null,
          user: null,
          loading: false,
          error:
            err instanceof Error ? err.message : "Failed to load session.",
        });
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [enabled, router]);

  // Renew shortly before the access token expires so long-lived dashboard
  // sessions keep working without re-validating on every navigation.
  useEffect(() => {
    if (!enabled || !state.token) return;

    const expiresAt = getAccessTokenClaims(state.token)?.exp;
    if (!expiresAt) return;

    const delay = Math.max(
      expiresAt * 1000 - Date.now() - REFRESH_LEEWAY_MS,
      0,
    );
    let cancelled = false;

    const timer = window.setTimeout(() => {
      void refreshSession().then((session) => {
        if (cancelled) return;
        if (!session) {
          router.replace("/login");
          return;
        }
        setState({
          token: session.token,
          user: session.user,
          loading: false,
          error: "",
        });
      });
    }, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled, state.token, router]);

  return state;
}

/**
 * Shared auth check for dashboard pages.
 *
 * Inside the dashboard layout this reads the single session loaded by the
 * layout provider. Outside it (e.g. checkout callbacks) it falls back to the
 * previous standalone behaviour: read sessionStorage, call `/auth/me`, and
 * attempt a refresh on 401 before redirecting to `/login`.
 */
export function useDashboardAuth(requiredRole?: string): DashboardAuthState {
  const router = useRouter();
  const shared = useDashboardSession();
  const standalone = useStandaloneDashboardSession(shared === null);
  const source = shared ?? standalone;

  const authorized =
    !requiredRole ||
    (source.user !== null && source.user.roles.includes(requiredRole));

  useEffect(() => {
    if (!requiredRole) return;
    if (source.loading || source.error) return;
    if (!source.user) return;
    if (!source.user.roles.includes(requiredRole)) {
      router.replace(roleHome(source.user));
    }
  }, [requiredRole, source.loading, source.error, source.user, router]);

  return {
    token: authorized ? source.token : null,
    user: authorized ? source.user : null,
    loading: source.loading,
    error: source.error,
  };
}
