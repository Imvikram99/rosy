import { AUDIT_EVENT_NAMES } from "@/types/domain";

import { recordAuditEvent } from "@/lib/audit/record-audit-event";
import { upsertIntegrationConnection } from "@/lib/repositories/integration-repository";
import { upsertUserByEmail } from "@/lib/repositories/user-repository";
import { createWorkspaceWithOwner } from "@/lib/repositories/workspace-repository";

async function main() {
  const timestamp = Date.now();
  const user = await upsertUserByEmail({
    email: `foundation-smoke+${timestamp}@example.com`,
    name: "Foundation Smoke"
  });

  const workspace = await createWorkspaceWithOwner({
    ownerUserId: user.id,
    name: `Foundation Smoke ${timestamp}`
  });

  const integration = await upsertIntegrationConnection({
    workspaceId: workspace.id,
    provider: "META",
    externalAccountId: `ig-${timestamp}`,
    status: "CONNECTED",
    accessToken: "placeholder_access_token"
  });

  await recordAuditEvent({
    workspaceId: workspace.id,
    eventName: AUDIT_EVENT_NAMES.WORKSPACE_CREATED,
    actorType: "USER",
    actorId: user.id,
    metadata: {
      source: "foundation-smoke",
      integrationId: integration.id
    }
  });

  console.log(
    JSON.stringify(
      {
        userId: user.id,
        workspaceId: workspace.id,
        integrationId: integration.id,
        status: "ok"
      },
      null,
      2
    )
  );
}

void main().catch((error: unknown) => {
  console.error("Foundation smoke failed", error);
  process.exit(1);
});
