import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { safeInternalPath } from "@/lib/redirect";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthShell>
      <LoginForm
        nextPath={params.next ? safeInternalPath(params.next) : undefined}
      />
    </AuthShell>
  );
}
