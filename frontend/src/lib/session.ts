import { ApiError, authApi, type SafeUser } from "@/lib/api";

export const ACCESS_TOKEN_KEY = "access_token";

const ROLE_PRIORITY = [
  "admin",
  "cooperative_agent",
  "cooperative",
  "farmer",
  "transporter",
  "buyer",
] as const;

const ROLE_HOME: Record<string, string> = {
  admin: "/admin",
  cooperative_agent: "/agent/dashboard",
  cooperative: "/cooperatives/dashboard",
  farmer: "/farmer/dashboard",
  transporter: "/transporter/dashboard",
  buyer: "/buyer/dashboard",
};

export interface SessionData {
  token: string;
  user: SafeUser;
}

export function getStoredAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(ACCESS_TOKEN_KEY);
}

export function storeAccessToken(token: string): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
}

export function clearAccessToken(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(ACCESS_TOKEN_KEY);
}

export interface AccessTokenClaims {
  sub?: string;
  roles?: string[];
  /** JWT expiry, in seconds since the Unix epoch. */
  exp?: number;
}

/** Read non-sensitive claims from the locally stored access token. */
export function getAccessTokenClaims(token: string | null): AccessTokenClaims | null {
  if (!token) return null;
  try {
    const segment = token.split(".")[1];
    if (!segment) return null;
    const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    const claims = JSON.parse(atob(padded)) as AccessTokenClaims;
    return claims;
  } catch {
    return null;
  }
}

export function getUserIdFromToken(token: string | null): string | null {
  return getAccessTokenClaims(token)?.sub ?? null;
}

export function primaryRole(user: SafeUser): string | undefined {
  return ROLE_PRIORITY.find((role) => user.roles.includes(role));
}

export function roleHome(user: SafeUser): string {
  const role = primaryRole(user);
  return role ? (ROLE_HOME[role] ?? "/account") : "/account";
}

export function resolvePostLoginPath(
  user: SafeUser,
  requestedPath: string | null,
): string {
  if (
    requestedPath &&
    requestedPath.startsWith("/") &&
    !requestedPath.startsWith("//") &&
    requestedPath !== "/account"
  ) {
    return requestedPath;
  }
  return roleHome(user);
}

let inFlightSession: Promise<SessionData | null> | null = null;
let inFlightRefresh: Promise<SessionData | null> | null = null;
let sessionEpoch = 0;

async function fetchSession(epoch: number): Promise<SessionData | null> {
  const stored = getStoredAccessToken();
  if (!stored) return null;

  try {
    const res = await authApi.me(stored);
    if (epoch !== sessionEpoch) return null;
    return { token: stored, user: res.data.user };
  } catch (err) {
    if ((err as ApiError).status !== 401) {
      throw err;
    }
    if (epoch !== sessionEpoch) return null;

    // Share the refresh with any proactive/expiry refresh in flight.
    return refreshSession();
  }
}

/**
 * Load the current session from sessionStorage. A 401 triggers one refresh
 * attempt using the HttpOnly refresh cookie.
 *
 * Concurrent callers share a single in-flight request so navigating between
 * authenticated views cannot fan out into duplicate `/auth/me` calls.
 */
export function loadSession(): Promise<SessionData | null> {
  if (inFlightSession) return inFlightSession;

  const epoch = sessionEpoch;
  const request = fetchSession(epoch).finally(() => {
    if (inFlightSession === request) inFlightSession = null;
  });
  inFlightSession = request;
  return request;
}

/**
 * Renew the session using the HttpOnly refresh cookie. Used to keep the
 * shared dashboard session valid without re-validating on every navigation.
 * Concurrent callers share a single in-flight refresh.
 */
export function refreshSession(): Promise<SessionData | null> {
  if (inFlightRefresh) return inFlightRefresh;

  const epoch = sessionEpoch;
  const request = (async () => {
    try {
      const refreshed = await authApi.refresh();
      if (epoch !== sessionEpoch) return null;
      storeAccessToken(refreshed.data.access_token);
      return {
        token: refreshed.data.access_token,
        user: refreshed.data.user,
      };
    } catch {
      if (epoch === sessionEpoch) clearAccessToken();
      return null;
    }
  })().finally(() => {
    if (inFlightRefresh === request) inFlightRefresh = null;
  });
  inFlightRefresh = request;
  return request;
}

export async function signOut(): Promise<void> {
  sessionEpoch += 1;
  inFlightSession = null;
  inFlightRefresh = null;
  try {
    await authApi.logout();
  } catch {
    // Best-effort: local session is cleared regardless.
  }
  clearAccessToken();
}
