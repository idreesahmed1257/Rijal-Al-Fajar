import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import { objectIdSchema, updateStudentSchema } from "@/lib/validations/schemas";
import { getStudentById, updateStudent } from "@/services/student.service";
import { handleApiError, jsonOk } from "@/lib/http/responses";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const validId = objectIdSchema.parse(id);
    const student = await getStudentById(validId);
    return jsonOk({ student });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const validId = objectIdSchema.parse(id);
    const body: unknown = await request.json();
    const parsed = updateStudentSchema.parse(body);
    const student = await updateStudent(validId, parsed);
    return jsonOk({ student });
  } catch (error) {
    return handleApiError(error);
  }
}
