import type { Request, Response, NextFunction } from "express";
import type { ZodError } from "zod";
import { env } from "../../config/env.js";
import { clearAuthCookies, getCookieNames, setAuthCookies } from "./auth.cookies.js";
import {
  RegisterSchema,
  VerifyPhoneSchema,
  ResendPhoneOtpSchema,
  VerifyEmailSchema,
  ResendEmailVerificationSchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
  LoginSchema,
} from "./auth.validation.js";
import {
  registerUser,
  verifyUserPhone,
  resendPhoneOtp,
  verifyUserEmail,
  resendEmailVerification,
  requestPasswordReset,
  resetUserPassword,
  loginUser,
  refreshSession,
  logoutUser,
  logoutAllSessions,
  getCurrentUser,
} from "./auth.service.js";

const { access: ACCESS_TOKEN_COOKIE, refresh: REFRESH_TOKEN_COOKIE } = getCookieNames();

function zodErrorToFields(err: ZodError) {
  return err.errors.map((e) => ({
    field: e.path.join("."),
    message: e.message,
  }));
}

// ─── Register ─────────────────────────────────────────────────────────────────

export async function register(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = RegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Validation failed.",
        errors: zodErrorToFields(parsed.error),
      });
      return;
    }

    const result = await registerUser(parsed.data);

    res.status(201).json({
      success: true,
      message: "Registration successful.",
      data: result,
    });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (
      e.code === "DUPLICATE_CONTACT" ||
      e.code === "VALIDATION_ERROR"
    ) {
      res.status(409).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

// ─── Phone verification ───────────────────────────────────────────────────────

export async function verifyPhone(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = VerifyPhoneSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Validation failed.",
        errors: zodErrorToFields(parsed.error),
      });
      return;
    }

    const result = await verifyUserPhone(parsed.data.user_id, parsed.data.otp);
    res.json({ success: true, message: "Phone number verified.", data: result });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "OTP_INVALID" || e.code === "NOT_FOUND") {
      res.status(400).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function resendOtp(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = ResendPhoneOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Validation failed.",
        errors: zodErrorToFields(parsed.error),
      });
      return;
    }

    await resendPhoneOtp(parsed.data.user_id);
    res.json({ success: true, message: "OTP sent." });
  } catch (err) {
    const e = err as Error & { code?: string; retryAfterSeconds?: number };
    if (e.code === "OTP_COOLDOWN") {
      res
        .status(429)
        .set("Retry-After", String(e.retryAfterSeconds ?? 60))
        .json({ success: false, error: { message: e.message } });
      return;
    }
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

// ─── Email verification ───────────────────────────────────────────────────────

export async function verifyEmail(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = VerifyEmailSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Validation failed.",
        errors: zodErrorToFields(parsed.error),
      });
      return;
    }

    const result = await verifyUserEmail({
      userId: parsed.data.user_id,
      email: parsed.data.email,
      otp: parsed.data.otp,
      code: parsed.data.code,
      verification_code: parsed.data.verification_code,
      token: parsed.data.token,
    });
    res.json({
      success: true,
      message: "Email address verified.",
      data: result,
    });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "EMAIL_TOKEN_INVALID" || e.code === "NOT_FOUND") {
      res.status(400).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function resendEmailVerify(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = ResendEmailVerificationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Validation failed.",
        errors: zodErrorToFields(parsed.error),
      });
      return;
    }

    await resendEmailVerification({
      userId: parsed.data.user_id,
      email: parsed.data.email,
    });
    res.json({
      success: true,
      message: "Verification code sent.",
      data: {
        retry_after_seconds: env.OTP_RESEND_COOLDOWN_SECONDS,
      },
    });
  } catch (err) {
    const e = err as Error & { code?: string; retryAfterSeconds?: number };
    if (e.code === "EMAIL_VERIFY_COOLDOWN") {
      res
        .status(429)
        .set("Retry-After", String(e.retryAfterSeconds ?? 60))
        .json({ success: false, error: { message: e.message } });
      return;
    }
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

// ─── Password reset ───────────────────────────────────────────────────────────

export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = ForgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Validation failed.",
        errors: zodErrorToFields(parsed.error),
      });
      return;
    }

    await requestPasswordReset(parsed.data);
    res.json({
      success: true,
      message:
        "If an account exists for that email or phone number, a reset code has been sent.",
      data: { retry_after_seconds: env.OTP_RESEND_COOLDOWN_SECONDS },
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = ResetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Validation failed.",
        errors: zodErrorToFields(parsed.error),
      });
      return;
    }

    await resetUserPassword(parsed.data);
    clearAuthCookies(res);
    res.json({
      success: true,
      message: "Password reset successful. Please sign in with your new password.",
    });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "PASSWORD_RESET_INVALID") {
      res.status(400).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

// ─── Login ────────────────────────────────────────────────────────────────────

export async function login(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Validation failed.",
        errors: zodErrorToFields(parsed.error),
      });
      return;
    }

    const userAgent = req.headers["user-agent"];
    const result = await loginUser(parsed.data, userAgent);

    setAuthCookies(res, {
      accessToken: result.access_token,
      refreshToken: result.refresh_token,
    });

    res.json({
      success: true,
      message: "Login successful.",
      data: {
        user: result.user,
        access_token: result.access_token,
      },
    });
  } catch (err) {
    const e = err as Error & {
      code?: string;
      userId?: string;
      email?: string | null;
      phoneNumber?: string | null;
    };
    if (
      e.code === "PHONE_NOT_VERIFIED" ||
      e.code === "EMAIL_NOT_VERIFIED"
    ) {
      res.status(401).json({
        success: false,
        error: { message: e.message },
        data: {
          user_id: e.userId,
          email: e.email ?? null,
          phone_number: e.phoneNumber ?? null,
        },
      });
      return;
    }
    if (e.code === "INVALID_CREDENTIALS") {
      res.status(401).json({ success: false, error: { message: e.message } });
      return;
    }
    if (e.code === "ACCOUNT_SUSPENDED") {
      res.status(403).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

// ─── Refresh ──────────────────────────────────────────────────────────────────

export async function refresh(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined;

    if (!rawRefreshToken) {
      clearAuthCookies(res);
      res.status(401).json({
        success: false,
        error: { message: "No refresh token. Please log in." },
      });
      return;
    }

    const userAgent = req.headers["user-agent"];
    const result = await refreshSession(rawRefreshToken, userAgent);

    setAuthCookies(res, {
      accessToken: result.access_token,
      refreshToken: result.refresh_token,
    });

    res.json({
      success: true,
      data: { access_token: result.access_token, user: result.user },
    });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "INVALID_TOKEN" || e.code === "NOT_FOUND") {
      clearAuthCookies(res);
      res.status(401).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

// ─── Logout ───────────────────────────────────────────────────────────────────

export async function logout(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined;

    if (rawRefreshToken) {
      await logoutUser(rawRefreshToken);
    }

    clearAuthCookies(res);
    res.json({ success: true, message: "Logged out." });
  } catch (err) {
    next(err);
  }
}

export async function logoutAll(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: { message: "Authentication required." },
      });
      return;
    }

    await logoutAllSessions(req.user.sub);
    clearAuthCookies(res);
    res.json({ success: true, message: "All sessions logged out." });
  } catch (err) {
    next(err);
  }
}

// ─── Me ───────────────────────────────────────────────────────────────────────

export async function me(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: { message: "Authentication required." },
      });
      return;
    }

    const user = await getCurrentUser(req.user.sub);
    res.json({ success: true, data: { user } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}
