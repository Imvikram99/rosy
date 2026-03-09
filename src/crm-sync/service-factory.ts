import { AttributionService } from "@/services/attribution-service";
import { HubSpotSyncService } from "@/crm-sync/hubspot-sync-service";
import {
  PrismaAttributionRepository,
  PrismaAuditEventRepository,
  PrismaContactMappingRepository,
  PrismaConversationItemRepository,
  PrismaCrmSyncRepository,
  PrismaIntegrationConnectionRepository,
  PrismaQualificationRecordRepository,
} from "@/crm-sync/prisma-repositories";
import { HubSpotClient } from "@/integrations/hubspot/client";

export function createHubSpotSyncService(): HubSpotSyncService {
  return new HubSpotSyncService({
    integrations: new PrismaIntegrationConnectionRepository(),
    conversations: new PrismaConversationItemRepository(),
    qualifications: new PrismaQualificationRecordRepository(),
    contactMappings: new PrismaContactMappingRepository(),
    crmSyncRecords: new PrismaCrmSyncRepository(),
    attributionRecords: new PrismaAttributionRepository(),
    auditEvents: new PrismaAuditEventRepository(),
    clientFactory: (connection) =>
      new HubSpotClient({
        accessToken: connection.accessToken,
      }),
  });
}

export function createAttributionService(): AttributionService {
  return new AttributionService({
    attributionRecords: new PrismaAttributionRepository(),
    conversations: new PrismaConversationItemRepository(),
    crmSyncRecords: new PrismaCrmSyncRepository(),
    auditEvents: new PrismaAuditEventRepository(),
  });
}
