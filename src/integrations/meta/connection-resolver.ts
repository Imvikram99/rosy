import { prisma } from "@/lib/db";

export async function resolveWorkspaceIdForMetaAccount(
  externalAccountId: string | null,
): Promise<string | null> {
  if (!externalAccountId) {
    return null;
  }

  const connection = await prisma.integrationConnection.findFirst({
    where: {
      provider: "META",
      externalAccountId,
      status: "CONNECTED",
    },
    select: {
      workspaceId: true,
    },
    orderBy: {
      createdAt: "asc",
    },
  });

  return connection?.workspaceId ?? null;
}
