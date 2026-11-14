import type { Request, Response, NextFunction } from "express";
import { CUSTOMER_SERVICES_OPEN } from "../shared/service-status";

// Existing sign-in/recovery and staff case-review workflows remain available.
// There is no customer or administrator bypass for moving money or performing KYC.
const authWrites = new Set([
  "/api/auth/login", "/api/auth/logout", "/api/auth/google",
  "/api/auth/forgot-password", "/api/auth/reset-password",
  "/api/auth/resend-verification", "/api/auth/resend-otp", "/api/auth/verify-otp",
]);

const serviceReads = /^\/api\/(?:portfolio(?:\/|$)|wallets?(?:\/|$)|fx-exchange(?:\/|$)|deposit(?:\/|$)|withdraw(?:\/|$)|crypto(?:\/|$)|transfer(?:\/|$)|checkout(?:\/|$)|paypal(?:\/|$)|kyc(?:\/|$)|investments?(?:\/|$)|investment-(?:products|performance|breakdown)(?:\/|$)|user-investments(?:\/|$)|ai-recommendations(?:\/|$))/i;

export function refusesPrelaunchRequest(method: string, path: string): boolean {
  if (CUSTOMER_SERVICES_OPEN) return false;
  const normalizedPath = path.toLowerCase().replace(/\/+$/, "");
  if (!normalizedPath.startsWith("/api/")) return false;
  if (["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase())) {
    // Some legacy GET handlers backfill financial records or query providers.
    // They must not run merely because a visitor follows a direct URL.
    return method.toUpperCase() !== "OPTIONS" && serviceReads.test(normalizedPath);
  }
  if (authWrites.has(normalizedPath)) return false;
  if (/^\/api\/admin\/compliance\/(?:smr|ttr|alert-review)$/.test(normalizedPath)) return false;
  if (/^\/api\/admin\/(?:freeze|unfreeze)\/[^/]+$/.test(normalizedPath)) return false;
  // Fail closed for new API writes as well as known funding, trading, transfer,
  // wallet, webhook, KYC and administrator transaction-completion handlers.
  return true;
}

export function prelaunchGuard(req: Request, res: Response, next: NextFunction) {
  if (!refusesPrelaunchRequest(req.method, req.path)) return next();
  return res.status(403).json({
    code: "services_unavailable",
    error: "Customer services are not active. AMAX is not yet registered with AUSTRAC. Transfers, exchanges, funding, live wallet creation and customer identity checks are unavailable.",
  });
}
