import { z } from "zod";

export const devLoginRequestSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(120).optional()
});

export const createWorkspaceRequestSchema = z.object({
  name: z.string().min(2).max(120),
  settingsJson: z.record(z.unknown()).optional()
});

export const createIntegrationRequestSchema = z.object({
  workspaceId: z.string().min(1),
  provider: z.enum(["META", "HUBSPOT"]),
  externalAccountId: z.string().min(1).optional(),
  status: z.enum(["CONNECTED", "DISCONNECTED", "ERROR", "NEEDS_REAUTH"]).optional(),
  accessToken: z.string().min(1).optional(),
  refreshToken: z.string().min(1).optional(),
  expiresAt: z.string().datetime().optional(),
  capabilitiesJson: z.record(z.unknown()).optional(),
  metadataJson: z.record(z.unknown()).optional()
});
