import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import { bulkPresentSchema } from "@/lib/validations/schemas";
import { bulkMarkPresent } from "@/services/attendance.service";
import { handleApiError, jsonOk } from "@/lib/http/responses";

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body: unknown = await request.json();
    const parsed = bulkPresentSchema.parse(body);
    const result = await bulkMarkPresent({
      dateKey: parsed.dateKey,
      adminId: admin.id,
    });
    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
