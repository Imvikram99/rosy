import { type User } from "@prisma/client";

import { createOpaqueToken, hashToken } from "@/lib/crypto/secrets";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";

export type SessionWithUser = {
  id: string;
  expiresAt: Date;
  lastSeenAt: Date | null;
  user: Pick<User, "id" | "email" | "name" | "role">;
};

export function getSessionCookieName(): string {
  return getEnv().SESSION_COOKIE_NAME;
}

function computeSessionExpiry(): Date {
  const hours = getEnv().SESSION_TTL_HOURS;
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

export async function createSessionForUser(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = createOpaqueToken();
  const tokenHash = hashToken(token);
  const expiresAt = computeSessionExpiry();

  await prisma.session.create({
    data: {
      userId,
      tokenHash,
      expiresAt
    }
  });

  return { token, expiresAt };
}

export async function getSessionWithUserByToken(token: string): Promise<SessionWithUser | null> {
  const tokenHash = hashToken(token);

  const session = await prisma.session.findFirst({
    where: {
      tokenHash,
      expiresAt: {
        gt: new Date()
      }
    },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          role: true
        }
      }
    }
  });

  if (!session) {
    return null;
  }

  return {
    id: session.id,
    expiresAt: session.expiresAt,
    lastSeenAt: session.lastSeenAt,
    user: session.user
  };
}

export async function touchSession(sessionId: string): Promise<void> {
  await prisma.session.update({
    where: {
      id: sessionId
    },
    data: {
      lastSeenAt: new Date()
    }
  });
}

export async function revokeSessionByToken(token: string): Promise<void> {
  await prisma.session.deleteMany({
    where: {
      tokenHash: hashToken(token)
    }
  });
}
