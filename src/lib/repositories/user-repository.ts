import { type User, type UserRole } from "@prisma/client";

import { prisma } from "@/lib/db";

export type UpsertUserByEmailInput = {
  email: string;
  name?: string;
  role?: UserRole;
};

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function upsertUserByEmail(input: UpsertUserByEmailInput): Promise<User> {
  const email = normalizeEmail(input.email);

  return prisma.user.upsert({
    where: { email },
    update: {
      name: input.name ?? undefined,
      role: input.role ?? undefined
    },
    create: {
      email,
      name: input.name,
      role: input.role ?? undefined
    }
  });
}

export async function getUserById(userId: string): Promise<User | null> {
  return prisma.user.findUnique({
    where: {
      id: userId
    }
  });
}
