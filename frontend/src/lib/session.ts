import { ApiError, authApi, setAuthTokenGetter, type SafeUser } from "@/lib/api";

export const ACCESS_TOKEN_KEY = "access_token"; // legacy cleanup only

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

// In-memory only (no localStorage/sessionStorage auth source). HTTP-only cookies are the real auth.
let memoryAccessToken: string | null = null;
setAuthTokenGetter(() => memoryAccessToken);

export function getStoredAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  try { sessionStorage.removeItem(ACCESS_TOKEN_KEY); } catch {}
  return memoryAccessToken;
}

export function storeAccessToken(token: string): void {
  if (typeof window === "undefined") return;
  memoryAccessToken = token;
  try { sessionStorage.removeItem(ACCESS_TOKEN_KEY); } catch {}
}

export function clearAccessToken(): void {
  if (typeof window === "undefined") return;
  memoryAccessToken = null;
  try { sessionStorage.removeItem(ACCESS_TOKEN_KEY); } catch {}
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
  try {
    const res = await authApi.me();
    if (epoch !== sessionEpoch) return null;
    const token = getStoredAccessToken() || "cookie-session";
    return { token, user: res.data.user };
  } catch (err) {
    if ((err as ApiError).status !== 401) {
      throw err;
    }
    if (epoch !== sessionEpoch) return null;
    return refreshSession();
  }
}

/**
 * Load the current session using HTTP-only auth cookies.
 * A 401 triggers one refresh attempt. Concurrent callers share one in-flight request.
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
      storeAccessToken(refreshed.data.access_token || "cookie-session");
      return {
        token: refreshed.data.access_token || "cookie-session",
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
