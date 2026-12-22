import { timingSafeEqual } from "crypto";
import { connectToDatabase } from "@/lib/db/mongoose";
import { Admin } from "@/models/Admin";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { normalizeEmail } from "@/lib/utils/normalize";
import { ApiError } from "@/lib/http/responses";

export interface AdminSummary {
  id: string;
  name: string;
  email: string;
  role: "owner" | "admin";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

function serializeAdmin(doc: {
  _id: { toString(): string };
  name: string;
  email: string;
  role: "owner" | "admin";
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}): AdminSummary {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    role: doc.role,
    isActive: doc.isActive,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function secretsMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

export async function hasOwnerAccount(): Promise<boolean> {
  await connectToDatabase();
  const count = await Admin.countDocuments({ role: "owner" });
  return count > 0;
}

export async function initializeOwnerAccount(input: {
  setupSecret?: string;
  name: string;
  email: string;
  password: string;
  skipSecretCheck?: boolean;
}): Promise<AdminSummary> {
  await connectToDatabase();

  if (!input.skipSecretCheck) {
    const expectedSecret = process.env.OWNER_SETUP_SECRET?.trim();
    if (!expectedSecret) {
      throw new ApiError(
        403,
        "Initial owner setup via web is disabled. Use the CLI setup command.",
        "SETUP_DISABLED"
      );
    }
    if (!input.setupSecret || !secretsMatch(input.setupSecret, expectedSecret)) {
      throw new ApiError(403, "Invalid setup secret.", "INVALID_SETUP_SECRET");
    }
  }

  const existingOwner = await Admin.exists({ role: "owner" });
  if (existingOwner) {
    throw new ApiError(
      409,
      "An owner account already exists.",
      "OWNER_EXISTS"
    );
  }

  const normalizedEmail = normalizeEmail(input.email);
  const existingEmail = await Admin.exists({ normalizedEmail });
  if (existingEmail) {
    throw new ApiError(
      409,
      "An administrator with this email already exists.",
      "EMAIL_EXISTS"
    );
  }

  const passwordHash = await hashPassword(input.password);
  const created = await Admin.create({
    name: input.name.trim(),
    email: input.email.trim(),
    normalizedEmail,
    passwordHash,
    role: "owner",
    isActive: true,
  });

  return serializeAdmin(created);
}

export async function authenticateAdmin(input: {
  email: string;
  password: string;
}): Promise<AdminSummary> {
  await connectToDatabase();
  const normalizedEmail = normalizeEmail(input.email);
  const admin = await Admin.findOne({ normalizedEmail })
    .select("+passwordHash")
    .lean();

  if (!admin) {
    throw new ApiError(
      401,
      "Invalid email or password.",
      "INVALID_CREDENTIALS"
    );
  }

  const passwordValid = await verifyPassword(input.password, admin.passwordHash);
  if (!passwordValid) {
    throw new ApiError(
      401,
      "Invalid email or password.",
      "INVALID_CREDENTIALS"
    );
  }

  if (!admin.isActive) {
    throw new ApiError(
      403,
      "This administrator account has been deactivated. Contact the primary administrator.",
      "ADMIN_DEACTIVATED"
    );
  }

  return serializeAdmin(admin);
}

export async function listAdmins(): Promise<AdminSummary[]> {
  await connectToDatabase();
  const admins = await Admin.find({})
    .select("name email role isActive createdAt updatedAt")
    .sort({ role: -1, isActive: -1, name: 1 })
    .lean();
  return admins.map(serializeAdmin);
}

export async function createAdmin(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AdminSummary> {
  await connectToDatabase();
  const normalizedEmail = normalizeEmail(input.email);
  const existing = await Admin.exists({ normalizedEmail });
  if (existing) {
    throw new ApiError(
      409,
      "An administrator with this email already exists.",
      "EMAIL_EXISTS"
    );
  }

  const passwordHash = await hashPassword(input.password);
  const created = await Admin.create({
    name: input.name.trim(),
    email: input.email.trim(),
    normalizedEmail,
    passwordHash,
    role: "admin",
    isActive: true,
  });

  return serializeAdmin(created);
}

export async function deactivateAdmin(
  adminId: string,
  actingOwnerId: string
): Promise<AdminSummary> {
  await connectToDatabase();
  if (adminId === actingOwnerId) {
    throw new ApiError(
      400,
      "You cannot deactivate your own account.",
      "CANNOT_DEACTIVATE_SELF"
    );
  }

  const target = await Admin.findById(adminId);
  if (!target) {
    throw new ApiError(404, "Administrator not found.", "ADMIN_NOT_FOUND");
  }

  if (target.role === "owner") {
    throw new ApiError(
      400,
      "The primary administrator account cannot be deactivated.",
      "CANNOT_DEACTIVATE_OWNER"
    );
  }

  target.isActive = false;
  await target.save();
  return serializeAdmin(target);
}

export async function activateAdmin(adminId: string): Promise<AdminSummary> {
  await connectToDatabase();
  const target = await Admin.findById(adminId);
  if (!target) {
    throw new ApiError(404, "Administrator not found.", "ADMIN_NOT_FOUND");
  }

  target.isActive = true;
  await target.save();
  return serializeAdmin(target);
}
