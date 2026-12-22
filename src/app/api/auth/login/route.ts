import { NextRequest } from "next/server";
import { loginSchema } from "@/lib/validations/schemas";
import { authenticateAdmin } from "@/services/admin.service";
import { setSessionCookie } from "@/lib/auth/session";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  recordFailedLoginAttempt,
} from "@/lib/auth/rate-limit";
import { handleApiError, jsonError, jsonOk } from "@/lib/http/responses";
import { normalizeEmail } from "@/lib/utils/normalize";

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const parsed = loginSchema.parse(body);
    const rateKey = `${getClientIp(request)}:${normalizeEmail(parsed.email)}`;

    const limit = checkLoginRateLimit(rateKey);
    if (!limit.allowed) {
      return jsonError(
        429,
        `Too many sign-in attempts. Please wait ${Math.ceil(limit.retryAfterSeconds / 60)} minute(s) and try again.`,
        "RATE_LIMITED"
      );
    }

    try {
      const admin = await authenticateAdmin(parsed);
      clearLoginRateLimit(rateKey);
      await setSessionCookie({ id: admin.id, role: admin.role });
      return jsonOk({ admin });
    } catch (authError) {
      recordFailedLoginAttempt(rateKey);
      throw authError;
    }
  } catch (error) {
    return handleApiError(error);
  }
}
