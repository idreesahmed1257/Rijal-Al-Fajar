import { getCurrentAdmin } from "@/lib/auth/session";
import { getDashboardSummary } from "@/services/dashboard.service";
import { handleApiError, jsonOk } from "@/lib/http/responses";

export async function GET() {
  try {
    const [admin, summary] = await Promise.all([
      getCurrentAdmin(),
      getDashboardSummary(),
    ]);
    return jsonOk(
      admin ? summary : { ...summary, recentActivity: [] }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
