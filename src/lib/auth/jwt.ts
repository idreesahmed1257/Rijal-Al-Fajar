import { SignJWT } from "jose/jwt/sign";
import { jwtVerify } from "jose/jwt/verify";
import { APP_CONFIG } from "@/config/app";

export interface SessionTokenPayload {
  sub: string;
  role: "owner" | "admin";
}

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "AUTH_SECRET environment variable must be at least 32 characters long."
    );
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  payload: SessionTokenPayload
): Promise<string> {
  const secretKey = getSecretKey();
  return new SignJWT({ role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${APP_CONFIG.sessionDurationSeconds}s`)
    .sign(secretKey);
}

export async function verifySessionToken(
  token: string
): Promise<SessionTokenPayload | null> {
  try {
    const secretKey = getSecretKey();
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ["HS256"],
    });
    if (
      typeof payload.sub !== "string" ||
      (payload.role !== "owner" && payload.role !== "admin")
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      role: payload.role,
    };
  } catch {
    return null;
  }
}
