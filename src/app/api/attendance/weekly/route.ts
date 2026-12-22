import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import { dateKeySchema } from "@/lib/validations/schemas";
import { getWeeklyAttendance } from "@/services/attendance.service";
import { handleApiError, jsonOk } from "@/lib/http/responses";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const weekStartParam = request.nextUrl.searchParams.get("weekStart");
    const weekStart = weekStartParam
      ? dateKeySchema.parse(weekStartParam)
      : undefined;
    const weekly = await getWeeklyAttendance(weekStart);
    return jsonOk(weekly);
  } catch (error) {
    return handleApiError(error);
  }
}
