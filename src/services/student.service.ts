import { connectToDatabase } from "@/lib/db/mongoose";
import { Student } from "@/models/Student";
import { normalizeName } from "@/lib/utils/normalize";
import { ApiError } from "@/lib/http/responses";

export interface StudentSummary {
  id: string;
  name: string;
  address: string;
  isActive: boolean;
  deactivatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

function serializeStudent(doc: {
  _id: { toString(): string };
  name: string;
  address?: string | null;
  isActive: boolean;
  deactivatedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): StudentSummary {
  return {
    id: doc._id.toString(),
    name: doc.name,
    address: doc.address ?? "",
    isActive: doc.isActive,
    deactivatedAt: doc.deactivatedAt ? doc.deactivatedAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export async function listStudents(options?: {
  includeInactive?: boolean;
}): Promise<StudentSummary[]> {
  await connectToDatabase();
  const filter = options?.includeInactive ? {} : { isActive: true };
  const students = await Student.find(filter)
    .sort({ isActive: -1, normalizedName: 1, createdAt: 1 })
    .lean();
  return students.map(serializeStudent);
}

export async function getStudentById(studentId: string): Promise<StudentSummary> {
  await connectToDatabase();
  const student = await Student.findById(studentId).lean();
  if (!student) {
    throw new ApiError(404, "Student not found.", "STUDENT_NOT_FOUND");
  }
  return serializeStudent(student);
}

export async function createStudent(input: {
  name: string;
  address?: string;
  allowDuplicate?: boolean;
}): Promise<StudentSummary> {
  await connectToDatabase();
  const trimmedName = input.name.trim();
  const normalized = normalizeName(trimmedName);

  if (!input.allowDuplicate) {
    const existingMatches = await Student.find({ normalizedName: normalized })
      .select("name address isActive")
      .lean();
    if (existingMatches.length > 0) {
      throw new ApiError(
        409,
        `A student named "${trimmedName}" already exists. Confirm if you want to add another student with the same name.`,
        "DUPLICATE_STUDENT_NAME",
        {
          existingStudents: existingMatches.map((match) => ({
            id: match._id.toString(),
            name: match.name,
            address: match.address ?? "",
            isActive: match.isActive,
          })),
        }
      );
    }
  }

  const created = await Student.create({
    name: trimmedName,
    normalizedName: normalized,
    address: (input.address ?? "").trim(),
    isActive: true,
    deactivatedAt: null,
  });

  return serializeStudent(created);
}

export async function updateStudent(
  studentId: string,
  input: { name: string; address?: string }
): Promise<StudentSummary> {
  await connectToDatabase();
  const student = await Student.findById(studentId);
  if (!student) {
    throw new ApiError(404, "Student not found.", "STUDENT_NOT_FOUND");
  }

  const trimmedName = input.name.trim();
  student.name = trimmedName;
  student.normalizedName = normalizeName(trimmedName);
  student.address = (input.address ?? "").trim();
  await student.save();

  return serializeStudent(student);
}

export async function deactivateStudent(
  studentId: string
): Promise<StudentSummary> {
  await connectToDatabase();
  const student = await Student.findById(studentId);
  if (!student) {
    throw new ApiError(404, "Student not found.", "STUDENT_NOT_FOUND");
  }

  if (student.isActive) {
    student.isActive = false;
    student.deactivatedAt = new Date();
    await student.save();
  }

  return serializeStudent(student);
}

export async function activateStudent(
  studentId: string
): Promise<StudentSummary> {
  await connectToDatabase();
  const student = await Student.findById(studentId);
  if (!student) {
    throw new ApiError(404, "Student not found.", "STUDENT_NOT_FOUND");
  }

  if (!student.isActive) {
    student.isActive = true;
    student.deactivatedAt = null;
    await student.save();
  }

  return serializeStudent(student);
}
