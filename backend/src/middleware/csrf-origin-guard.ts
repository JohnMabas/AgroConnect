import type { NextFunction, Request, Response } from "express";
import { isAllowedOrigin } from "../config/cors.js";

const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Minimal CSRF defense for cookie-authenticated API requests:
 * - allow safe methods
 * - require Origin (or Referer origin) to be trusted when present/cross-site
 * - CORS still enforces browser preflights; this blocks credentialed unsafe requests from untrusted origins
 */
const EXEMPT_PREFIXES = [
  "/api/payments/paystack", // provider webhook (signature-verified)
  "/api/ussd",
  "/api/voice",
];

export function csrfOriginGuard(req: Request, res: Response, next: NextFunction): void {
  if (SAFE.has(req.method.toUpperCase())) return next();
  if (EXEMPT_PREFIXES.some((p) => req.originalUrl.startsWith(p))) return next();

  const origin = req.headers.origin;
  if (typeof origin === "string" && origin) {
    if (!isAllowedOrigin(origin)) {
      res.status(403).json({ success: false, error: { message: "CSRF blocked: untrusted origin." } });
      return;
    }
    return next();
  }

  // Some same-site/non-browser clients omit Origin. Only enforce when a browser Origin is present.
  // If there is a referer, validate its origin.
  const referer = req.headers.referer;
  if (typeof referer === "string" && referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (!isAllowedOrigin(refOrigin)) {
        res.status(403).json({ success: false, error: { message: "CSRF blocked: untrusted referer." } });
        return;
      }
    } catch {
      res.status(403).json({ success: false, error: { message: "CSRF blocked: invalid referer." } });
      return;
    }
  }

  return next();
}
