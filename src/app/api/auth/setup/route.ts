import { NextRequest } from "next/server";
import { ownerSetupSchema } from "@/lib/validations/schemas";
import {
  hasOwnerAccount,
  initializeOwnerAccount,
} from "@/services/admin.service";
import { setSessionCookie } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http/responses";

export async function GET() {
  try {
    const ownerExists = await hasOwnerAccount();
    const webSetupEnabled =
      !ownerExists && Boolean(process.env.OWNER_SETUP_SECRET?.trim());
    return jsonOk({ ownerExists, webSetupEnabled });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const parsed = ownerSetupSchema.parse(body);
    const owner = await initializeOwnerAccount(parsed);
    await setSessionCookie({ id: owner.id, role: owner.role });
    return jsonOk({ admin: owner }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
