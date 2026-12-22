import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import { objectIdSchema } from "@/lib/validations/schemas";
import { deactivateStudent } from "@/services/student.service";
import { handleApiError, jsonOk } from "@/lib/http/responses";

export async function PATCH(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const validId = objectIdSchema.parse(id);
    const student = await deactivateStudent(validId);
    return jsonOk({ student });
  } catch (error) {
    return handleApiError(error);
  }
}
