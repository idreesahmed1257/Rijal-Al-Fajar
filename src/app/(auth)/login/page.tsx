import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth/session";
import { hasOwnerAccount } from "@/services/admin.service";
import { LoginForm } from "@/components/auth/LoginForm";

export const dynamic = "force-dynamic";

interface LoginPageProps {
  searchParams: Promise<{ expired?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const admin = await getCurrentAdmin();
  if (admin) {
    redirect("/dashboard");
  }

  const params = await searchParams;
  let ownerExists = true;
  let webSetupEnabled = false;
  try {
    ownerExists = await hasOwnerAccount();
    webSetupEnabled =
      !ownerExists && Boolean(process.env.OWNER_SETUP_SECRET?.trim());
  } catch {
    ownerExists = true;
    webSetupEnabled = false;
  }

  return (
    <LoginForm
      sessionExpired={params.expired === "1"}
      ownerExists={ownerExists}
      webSetupEnabled={webSetupEnabled}
    />
  );
}
