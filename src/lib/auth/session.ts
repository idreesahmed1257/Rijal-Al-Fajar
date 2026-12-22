import { cookies } from "next/headers";
import { APP_CONFIG } from "@/config/app";
import { connectToDatabase } from "@/lib/db/mongoose";
import { Admin } from "@/models/Admin";
import { signSessionToken, verifySessionToken } from "@/lib/auth/jwt";
import { ApiError } from "@/lib/http/responses";

export interface AuthenticatedAdmin {
  id: string;
  name: string;
  email: string;
  role: "owner" | "admin";
  isActive: boolean;
}

export async function setSessionCookie(admin: {
  id: string;
  role: "owner" | "admin";
}): Promise<void> {
  const token = await signSessionToken({
    sub: admin.id,
    role: admin.role,
  });
  const cookieStore = await cookies();
  cookieStore.set(APP_CONFIG.sessionCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: APP_CONFIG.sessionDurationSeconds,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(APP_CONFIG.sessionCookieName, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentAdmin(): Promise<AuthenticatedAdmin | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(APP_CONFIG.sessionCookieName)?.value;
  if (!token) {
    return null;
  }

  const payload = await verifySessionToken(token);
  if (!payload) {
    return null;
  }

  await connectToDatabase();
  const admin = await Admin.findById(payload.sub)
    .select("name email role isActive")
    .lean();

  if (!admin || !admin.isActive) {
    return null;
  }

  return {
    id: admin._id.toString(),
    name: admin.name,
    email: admin.email,
    role: admin.role,
    isActive: admin.isActive,
  };
}

export async function requireAdmin(): Promise<AuthenticatedAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    throw new ApiError(401, "Your session has expired. Please sign in again.", "UNAUTHORIZED");
  }
  return admin;
}

export async function requireOwner(): Promise<AuthenticatedAdmin> {
  const admin = await requireAdmin();
  if (admin.role !== "owner") {
    throw new ApiError(
      403,
      "Only the primary administrator can perform this action.",
      "FORBIDDEN"
    );
  }
  return admin;
}
