import { clearSessionCookie } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http/responses";

export async function POST() {
  try {
    await clearSessionCookie();
    return jsonOk({ signedOut: true });
  } catch (error) {
    return handleApiError(error);
  }
}
