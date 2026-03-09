import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import { getSessionCookieName, revokeSessionByToken } from "@/lib/auth/session";

export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  const cookieName = getSessionCookieName();
  const sessionToken = request.cookies.get(cookieName)?.value;

  if (sessionToken) {
    await revokeSessionByToken(sessionToken);
  }

  cookieStore.set({
    name: cookieName,
    value: "",
    expires: new Date(0),
    path: "/",
    httpOnly: true,
    sameSite: "lax"
  });

  if (request.headers.get("accept")?.includes("application/json")) {
    return NextResponse.json({ ok: true });
  }

  return NextResponse.redirect(new URL("/login", request.url));
}
