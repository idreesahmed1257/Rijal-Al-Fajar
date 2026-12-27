import { NextRequest } from "next/server";
import { getCurrentAdmin } from "@/lib/auth/session";
import { monthKeySchema } from "@/lib/validations/schemas";
import { getMonthlyAttendance } from "@/services/attendance.service";
import { handleApiError, jsonOk } from "@/lib/http/responses";

export async function GET(request: NextRequest) {
  try {
    const month = request.nextUrl.searchParams.get("month");
    const monthKey = month ? monthKeySchema.parse(month) : undefined;
    const admin = await getCurrentAdmin();
    return jsonOk(
      await getMonthlyAttendance(monthKey, { includeAddresses: Boolean(admin) })
    );
  } catch (error) {
    return handleApiError(error);
  }
}
