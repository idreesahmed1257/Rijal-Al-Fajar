import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import {
  clearDaySchema,
  dateKeySchema,
  markAttendanceSchema,
} from "@/lib/validations/schemas";
import {
  clearAttendanceDay,
  getDailyAttendance,
  markAttendance,
} from "@/services/attendance.service";
import { handleApiError, jsonOk } from "@/lib/http/responses";

export async function GET(request: NextRequest) {
  try {
    const dateParam = request.nextUrl.searchParams.get("date");
    const dateKey = dateParam ? dateKeySchema.parse(dateParam) : undefined;
    const attendance = await getDailyAttendance(dateKey);
    return jsonOk(attendance);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body: unknown = await request.json();
    const parsed = markAttendanceSchema.parse(body);
    const record = await markAttendance({
      studentId: parsed.studentId,
      dateKey: parsed.dateKey,
      status: parsed.status,
      adminId: admin.id,
    });
    return jsonOk({ record });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requireAdmin();
    const body: unknown = await request.json();
    const { dateKey } = clearDaySchema.parse(body);
    return jsonOk(await clearAttendanceDay(dateKey));
  } catch (error) {
    return handleApiError(error);
  }
}
