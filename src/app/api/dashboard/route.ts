import { requireAdmin } from "@/lib/auth/session";
import { getDashboardSummary } from "@/services/dashboard.service";
import { handleApiError, jsonOk } from "@/lib/http/responses";

export async function GET() {
  try {
    await requireAdmin();
    const summary = await getDashboardSummary();
    return jsonOk(summary);
  } catch (error) {
    return handleApiError(error);
  }
}
