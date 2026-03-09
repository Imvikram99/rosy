import { cookies } from "next/headers";

import { getSessionCookieName, getSessionWithUserByToken, touchSession } from "@/lib/auth/session";

export type AuthenticatedUser = {
  id: string;
  email: string;
  name: string | null;
  role: "OWNER" | "ADMIN" | "OPERATOR";
};

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(getSessionCookieName())?.value;

  if (!sessionToken) {
    return null;
  }

  const session = await getSessionWithUserByToken(sessionToken);

  if (!session) {
    return null;
  }

  // Keep a lightweight heartbeat so stale sessions can be observed.
  await touchSession(session.id);

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role
  };
}
