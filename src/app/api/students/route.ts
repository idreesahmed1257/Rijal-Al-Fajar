import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import { createStudentSchema } from "@/lib/validations/schemas";
import { createStudent, listStudents } from "@/services/student.service";
import {
  assertNotFutureDate,
  markAttendance,
} from "@/services/attendance.service";
import { handleApiError, jsonOk } from "@/lib/http/responses";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const includeInactive =
      request.nextUrl.searchParams.get("includeInactive") === "true";
    const students = await listStudents({ includeInactive });
    return jsonOk({ students });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body: unknown = await request.json();
    const { markPresentOn, ...input } = createStudentSchema.parse(body);
    if (markPresentOn) assertNotFutureDate(markPresentOn);
    const student = await createStudent(input);
    const record = markPresentOn
      ? await markAttendance({
          studentId: student.id,
          dateKey: markPresentOn,
          status: "present",
          adminId: admin.id,
        })
      : null;
    return jsonOk({ student, record }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
