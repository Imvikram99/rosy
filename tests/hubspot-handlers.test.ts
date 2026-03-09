import assert from "node:assert/strict";
import test from "node:test";

import { getHubSpotCallback, postHubSpotConnect } from "../src/api/hubspot-handlers";
import type { IntegrationConnectionRepository } from "../src/domain/repositories";
import type { IntegrationConnection } from "../src/domain/types";

class FakeIntegrationConnectionRepository implements IntegrationConnectionRepository {
  public lastUpserted: IntegrationConnection | null = null;

  async getActiveHubSpotConnection(): Promise<IntegrationConnection | null> {
    return null;
  }

  async upsertHubSpotConnection(connection: IntegrationConnection): Promise<IntegrationConnection> {
    this.lastUpserted = connection;

    return {
      ...connection,
      id: "persisted_connection_123",
      updatedAt: new Date("2026-03-09T10:05:00.000Z"),
    };
  }
}

test("getHubSpotCallback returns the persisted connection id from the repository", async () => {
  const integrations = new FakeIntegrationConnectionRepository();
  const oauthConfig = {
    clientId: "client_123",
    clientSecret: "secret_123",
    redirectUri: "https://example.com/api/integrations/hubspot/callback",
  };
  const stateSecret = "state_secret_123";

  const connectResponse = await postHubSpotConnect(
    {
      workspaceId: "ws_123",
    },
    {
      oauthConfig,
      integrations,
      stateSecret,
      now: () => new Date("2026-03-09T10:00:00.000Z"),
      idGenerator: () => "generated_nonce_123",
    },
  );

  const callbackResponse = await getHubSpotCallback(
    {
      workspaceId: "ws_123",
      query: {
        code: "auth_code_123",
        state: connectResponse.body.state,
      },
    },
    {
      oauthConfig,
      integrations,
      stateSecret,
      now: () => new Date("2026-03-09T10:00:00.000Z"),
      idGenerator: () => "temporary_connection_id_456",
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            access_token: "access_token_123",
            refresh_token: "refresh_token_123",
            expires_in: 3600,
            token_type: "bearer",
            scope: "crm.objects.contacts.read crm.objects.contacts.write oauth",
          }),
          {
            status: 200,
            headers: {
              "content-type": "application/json",
            },
          },
        ),
    },
  );

  assert.equal(callbackResponse.status, 200);
  assert.equal(callbackResponse.body.connected, true);
  assert.equal(callbackResponse.body.connectionId, "persisted_connection_123");
  assert.notEqual(callbackResponse.body.connectionId, "temporary_connection_id_456");
  assert.equal(integrations.lastUpserted?.id, "temporary_connection_id_456");
});
