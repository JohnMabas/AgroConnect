import type { Response } from "express";
import { env } from "../../config/env.js";

const isProd = env.NODE_ENV === "production";

function baseOptions() {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    domain: env.COOKIE_DOMAIN,
    path: "/" as const,
  };
}

export function setAuthCookies(
  res: Response,
  tokens: { accessToken: string; refreshToken: string },
): void {
  res.cookie(env.ACCESS_TOKEN_COOKIE_NAME, tokens.accessToken, {
    ...baseOptions(),
    maxAge: env.ACCESS_TOKEN_MAX_AGE_MS,
  });
  // Refresh token is scoped to auth endpoints.
  res.cookie(env.REFRESH_TOKEN_COOKIE_NAME, tokens.refreshToken, {
    ...baseOptions(),
    path: "/api/auth",
    maxAge: env.REFRESH_TOKEN_MAX_AGE_MS,
  });
}

export function clearAuthCookies(res: Response): void {
  const accessOpts = { ...baseOptions() };
  const refreshOpts = { ...baseOptions(), path: "/api/auth" as const };
  res.clearCookie(env.ACCESS_TOKEN_COOKIE_NAME, accessOpts);
  res.clearCookie(env.REFRESH_TOKEN_COOKIE_NAME, refreshOpts);
  // Legacy path cleanup
  res.clearCookie(env.REFRESH_TOKEN_COOKIE_NAME, { ...baseOptions(), path: "/api/auth" });
}

export function getCookieNames() {
  return {
    access: env.ACCESS_TOKEN_COOKIE_NAME,
    refresh: env.REFRESH_TOKEN_COOKIE_NAME,
  };
}
