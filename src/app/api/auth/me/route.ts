import { requireAdmin } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http/responses";

export async function GET() {
  try {
    const admin = await requireAdmin();
    return jsonOk({ admin });
  } catch (error) {
    return handleApiError(error);
  }
}
