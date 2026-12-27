import { z } from "zod";
import { isValidDateKey, isValidMonthKey } from "@/lib/dates/timezone";

export const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid identifier.");

export const dateKeySchema = z
  .string()
  .refine(isValidDateKey, "Date must be a valid YYYY-MM-DD value.");

export const monthKeySchema = z
  .string()
  .refine(isValidMonthKey, "Month must be a valid YYYY-MM value.");

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password.").max(128),
});

export const ownerSetupSchema = z.object({
  setupSecret: z.string().min(1, "Setup secret is required."),
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(100, "Name must be at most 100 characters."),
  email: z.string().trim().email("Enter a valid email address.").max(254),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be at most 128 characters."),
});

export const createAdminSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(100, "Name must be at most 100 characters."),
  email: z.string().trim().email("Enter a valid email address.").max(254),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be at most 128 characters."),
});

export const createStudentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Student name is required.")
    .max(100, "Student name must be at most 100 characters."),
  address: z
    .string()
    .trim()
    .max(400, "Address must be at most 400 characters.")
    .optional()
    .default(""),
  allowDuplicate: z.boolean().optional().default(false),
  markPresentOn: dateKeySchema.optional(),
});

export const updateStudentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Student name is required.")
    .max(100, "Student name must be at most 100 characters."),
  address: z
    .string()
    .trim()
    .max(400, "Address must be at most 400 characters.")
    .optional()
    .default(""),
});

export const markAttendanceSchema = z.object({
  studentId: objectIdSchema,
  dateKey: dateKeySchema,
  status: z.enum(["present", "absent"]),
});

export const bulkPresentSchema = z.object({
  dateKey: dateKeySchema,
});

export const clearDaySchema = z.object({
  dateKey: dateKeySchema,
});

export type LoginInput = z.infer<typeof loginSchema>;
export type OwnerSetupInput = z.infer<typeof ownerSetupSchema>;
export type CreateAdminInput = z.infer<typeof createAdminSchema>;
export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;
export type MarkAttendanceInput = z.infer<typeof markAttendanceSchema>;
export type BulkPresentInput = z.infer<typeof bulkPresentSchema>;
