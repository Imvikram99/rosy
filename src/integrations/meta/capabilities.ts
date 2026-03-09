import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import type { MetaInboundEventType } from "./types";

interface MetaCapabilityFlags {
  can_receive_dm_events?: boolean;
  can_receive_comment_events?: boolean;
  can_send_dm_replies?: boolean;
  can_post_comment_replies?: boolean;
  [key: string]: unknown;
}

function asCapabilities(value: unknown): MetaCapabilityFlags {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return { ...(value as MetaCapabilityFlags) };
}

function patchFromInboundEventType(eventType: MetaInboundEventType): MetaCapabilityFlags {
  switch (eventType) {
    case "dm":
      return { can_receive_dm_events: true };
    case "comment":
    case "comment_reply":
      return { can_receive_comment_events: true };
    default:
      return {};
  }
}

function hasChanges(
  current: MetaCapabilityFlags,
  next: MetaCapabilityFlags,
  keys: string[],
): boolean {
  return keys.some((key) => current[key] !== next[key]);
}

export async function hydrateMetaReceiveCapabilities(
  workspaceId: string,
  externalAccountId: string | null,
  eventType: MetaInboundEventType,
): Promise<void> {
  const connection = await prisma.integrationConnection.findFirst({
    where: {
      workspaceId,
      provider: "META",
      ...(externalAccountId ? { externalAccountId } : {}),
    },
    orderBy: {
      createdAt: "asc",
    },
  });

  if (!connection) {
    return;
  }

  const patch = patchFromInboundEventType(eventType);
  const patchKeys = Object.keys(patch);
  if (patchKeys.length === 0) {
    return;
  }

  const current = asCapabilities(connection.capabilitiesJson);
  const next: MetaCapabilityFlags = {
    ...current,
    ...patch,
  };

  if (!hasChanges(current, next, patchKeys)) {
    return;
  }

  await prisma.integrationConnection.update({
    where: { id: connection.id },
    data: { capabilitiesJson: next as Prisma.InputJsonValue },
  });
}
