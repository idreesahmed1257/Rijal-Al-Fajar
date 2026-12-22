import { describe, it, expect, beforeEach } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { signSessionToken, verifySessionToken } from "@/lib/auth/jwt";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  recordFailedLoginAttempt,
  resetAllRateLimits,
} from "@/lib/auth/rate-limit";

describe("Authentication security helpers", () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = "test-secret-key-with-at-least-32-characters-1234";
    resetAllRateLimits();
  });

  it("hashes and verifies passwords with bcrypt", async () => {
    const hash = await hashPassword("StrongPass123!");
    expect(hash).not.toBe("StrongPass123!");
    expect(await verifyPassword("StrongPass123!", hash)).toBe(true);
    expect(await verifyPassword("WrongPass!", hash)).toBe(false);
  });

  it("signs and verifies session tokens and rejects tampered tokens", async () => {
    const token = await signSessionToken({
      sub: "507f1f77bcf86cd799439011",
      role: "owner",
    });

    const payload = await verifySessionToken(token);
    expect(payload).toEqual({
      sub: "507f1f77bcf86cd799439011",
      role: "owner",
    });

    expect(await verifySessionToken(`${token}tampered`)).toBeNull();
  });

  it("rate-limits repeated failed login attempts and resets on success", () => {
    const key = "127.0.0.1:admin@example.com";
    const start = 1_700_000_000_000;

    for (let i = 0; i < 10; i++) {
      expect(checkLoginRateLimit(key, start + i * 1000).allowed).toBe(true);
      recordFailedLoginAttempt(key, start + i * 1000);
    }

    const blocked = checkLoginRateLimit(key, start + 11_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    clearLoginRateLimit(key);
    expect(checkLoginRateLimit(key, start + 12_000).allowed).toBe(true);
  });
});
