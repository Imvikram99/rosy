import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import { createSessionForUser, getSessionCookieName } from "@/lib/auth/session";
import { getEnv, isDevAuthEnabled } from "@/lib/env";
import { childLogger } from "@/lib/logger";
import { getRequestContext } from "@/lib/request-context";
import { upsertUserByEmail } from "@/lib/repositories/user-repository";
import { devLoginRequestSchema } from "@/types/api";

export async function POST(request: NextRequest) {
  if (!isDevAuthEnabled()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const context = getRequestContext(request);
  const log = childLogger({ route: "/api/auth/dev-login", ...context });

  const payload = await request.json().catch(() => null);
  const parsed = devLoginRequestSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid login payload"
      },
      {
        status: 400
      }
    );
  }

  const user = await upsertUserByEmail(parsed.data);
  const session = await createSessionForUser(user.id);
  const cookieStore = await cookies();

  cookieStore.set({
    name: getSessionCookieName(),
    value: session.token,
    expires: session.expiresAt,
    httpOnly: true,
    sameSite: "lax",
    secure: getEnv().NODE_ENV === "production",
    path: "/"
  });

  log.info({ userId: user.id }, "Session created");

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role
    }
  });
}
