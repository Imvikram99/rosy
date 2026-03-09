import { type IntegrationConnection, type Prisma, type Provider } from "@prisma/client";

import { encryptSecret } from "@/lib/crypto/secrets";
import { prisma } from "@/lib/db";

export type UpsertIntegrationConnectionInput = {
  workspaceId: string;
  provider: Provider;
  externalAccountId?: string;
  status?: "CONNECTED" | "DISCONNECTED" | "ERROR" | "NEEDS_REAUTH";
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: Date;
  capabilitiesJson?: Prisma.InputJsonValue;
  metadataJson?: Prisma.InputJsonValue;
};

export async function upsertIntegrationConnection(
  input: UpsertIntegrationConnectionInput
): Promise<IntegrationConnection> {
  const externalAccountId = input.externalAccountId ?? null;

  const existing = await prisma.integrationConnection.findFirst({
    where: {
      workspaceId: input.workspaceId,
      provider: input.provider,
      externalAccountId
    }
  });

  const encryptedAccessToken = input.accessToken ? encryptSecret(input.accessToken) : undefined;
  const encryptedRefreshToken = input.refreshToken ? encryptSecret(input.refreshToken) : undefined;

  if (existing) {
    return prisma.integrationConnection.update({
      where: {
        id: existing.id
      },
      data: {
        status: input.status,
        accessTokenEncrypted: encryptedAccessToken,
        refreshTokenEncrypted: encryptedRefreshToken,
        expiresAt: input.expiresAt,
        capabilitiesJson: input.capabilitiesJson,
        metadataJson: input.metadataJson
      }
    });
  }

  return prisma.integrationConnection.create({
    data: {
      workspaceId: input.workspaceId,
      provider: input.provider,
      externalAccountId,
      status: input.status ?? "CONNECTED",
      accessTokenEncrypted: encryptedAccessToken,
      refreshTokenEncrypted: encryptedRefreshToken,
      expiresAt: input.expiresAt,
      capabilitiesJson: input.capabilitiesJson,
      metadataJson: input.metadataJson
    }
  });
}

export async function listWorkspaceIntegrations(workspaceId: string): Promise<IntegrationConnection[]> {
  return prisma.integrationConnection.findMany({
    where: {
      workspaceId
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}
