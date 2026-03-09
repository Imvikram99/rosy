import Link from "next/link";

import { requireUser } from "@/lib/auth/require-user";

export default async function AppLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await requireUser();

  return (
    <main>
      <header className="header">
        <div>
          <h1>Rosy App Shell</h1>
          <p className="muted">
            Signed in as <strong>{user.email}</strong>
          </p>
        </div>
        <nav className="stack" style={{ gap: "0.5rem", width: "220px" }}>
          <Link href="/app">Foundation Dashboard</Link>
          <Link href="/inbox">Inbox (Thread 2)</Link>
          <Link href="/app/attribution">Attribution View</Link>
          <form className="inline-form" action="/api/auth/logout" method="post">
            <button type="submit">Logout</button>
          </form>
        </nav>
      </header>
      {children}
    </main>
  );
}
