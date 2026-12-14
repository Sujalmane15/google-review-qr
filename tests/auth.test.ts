import { describe, it, expect } from "vitest";
import { SignJWT } from "jose";
import {
  createAdminToken,
  verifyAdminToken,
  verifyAuthToken,
  checkLoginRateLimit,
} from "@/lib/auth";

describe("Admin Authentication & Security", () => {
  it("should create and verify valid admin JWT session tokens", async () => {
    const token = await createAdminToken();
    expect(typeof token).toBe("string");

    const isValid = await verifyAdminToken(token);
    expect(isValid).toBe(true);
  });

  it("should reject tampered or corrupted session tokens", async () => {
    const validToken = await createAdminToken();
    const tamperedToken = validToken.slice(0, -6) + "xxxxxx";

    const isValid = await verifyAdminToken(tamperedToken);
    expect(isValid).toBe(false);
  });

  it("should reject invalid token formats", async () => {
    const isValid = await verifyAdminToken("not.a.valid.jwt");
    expect(isValid).toBe(false);
  });

  it("should reject JWT tokens missing userId or with invalid role", async () => {
    const secret = new TextEncoder().encode("default-dev-secret-key-change-in-production-123456");
    const missingUserIdToken = await new SignJWT({ role: "admin" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(secret);

    expect(await verifyAuthToken(missingUserIdToken)).toBeNull();

    const invalidRoleToken = await new SignJWT({ userId: "u-1", role: "superhacker" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(secret);

    expect(await verifyAuthToken(invalidRoleToken)).toBeNull();
  });

  it("should enforce rate limiting on consecutive attempts", () => {
    const testIp = `192.0.2.${Math.floor(Math.random() * 200) + 10}`;

    // 5 allowed attempts
    for (let i = 0; i < 5; i++) {
      const res = checkLoginRateLimit(testIp);
      expect(res.allowed).toBe(true);
    }

    // 6th attempt must be rejected
    const blockedRes = checkLoginRateLimit(testIp);
    expect(blockedRes.allowed).toBe(false);
    expect(blockedRes.remainingAttempts).toBe(0);
  });
});
