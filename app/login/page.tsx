import { redirect } from "next/navigation";

import { LoginForm } from "@/components/login-form";
import { getCurrentUser } from "@/lib/auth/current-user";
import { isDevAuthEnabled } from "@/lib/env";

export default async function LoginPage() {
  const user = await getCurrentUser();

  if (user) {
    redirect("/app");
  }

  const devAuthEnabled = isDevAuthEnabled();

  return (
    <main>
      <section className="card stack">
        <h1>Rosy Foundation Login</h1>
        <p className="muted">
          {devAuthEnabled
            ? "Development auth shell. Sign in with any email to access the app workspace."
            : "Development auth is disabled. Set ALLOW_DEV_AUTH=true in your local environment to use the temporary login flow."}
        </p>
        {devAuthEnabled ? <LoginForm /> : null}
      </section>
    </main>
  );
}
