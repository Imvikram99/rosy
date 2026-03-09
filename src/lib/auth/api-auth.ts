import { type NextRequest } from "next/server";

import { getSessionCookieName, getSessionWithUserByToken, touchSession } from "@/lib/auth/session";

export type ApiUser = {
  id: string;
  email: string;
  name: string | null;
  role: "OWNER" | "ADMIN" | "OPERATOR";
};

export async function getApiUser(request: NextRequest): Promise<ApiUser | null> {
  const token = request.cookies.get(getSessionCookieName())?.value;

  if (!token) {
    return null;
  }

  const session = await getSessionWithUserByToken(token);

  if (!session) {
    return null;
  }

  await touchSession(session.id);

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role
  };
}
