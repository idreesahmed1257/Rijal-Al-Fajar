import { NextRequest } from "next/server";
import { requireOwner } from "@/lib/auth/session";
import { createAdminSchema } from "@/lib/validations/schemas";
import { createAdmin, listAdmins } from "@/services/admin.service";
import { handleApiError, jsonOk } from "@/lib/http/responses";

export async function GET() {
  try {
    await requireOwner();
    const admins = await listAdmins();
    return jsonOk({ admins });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireOwner();
    const body: unknown = await request.json();
    const parsed = createAdminSchema.parse(body);
    const admin = await createAdmin(parsed);
    return jsonOk({ admin }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
