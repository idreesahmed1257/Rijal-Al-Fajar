import { NextRequest } from "next/server";
import { requireOwner } from "@/lib/auth/session";
import { objectIdSchema } from "@/lib/validations/schemas";
import { deactivateAdmin } from "@/services/admin.service";
import { handleApiError, jsonOk } from "@/lib/http/responses";

export async function PATCH(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const owner = await requireOwner();
    const { id } = await context.params;
    const validId = objectIdSchema.parse(id);
    const admin = await deactivateAdmin(validId, owner.id);
    return jsonOk({ admin });
  } catch (error) {
    return handleApiError(error);
  }
}
