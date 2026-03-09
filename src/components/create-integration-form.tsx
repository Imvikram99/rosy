"use client";

import { FormEvent, useState } from "react";

type WorkspaceOption = {
  id: string;
  name: string;
};

type Props = {
  workspaces: WorkspaceOption[];
};

export function CreateIntegrationForm({ workspaces }: Props) {
  const [workspaceId, setWorkspaceId] = useState(workspaces[0]?.id ?? "");
  const [provider, setProvider] = useState<"META" | "HUBSPOT">("META");
  const [externalAccountId, setExternalAccountId] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [refreshToken, setRefreshToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!workspaceId) {
      setMessage("Create a workspace first.");
      return;
    }

    setSubmitting(true);
    setMessage(null);

    try {
      const response = await fetch("/api/integrations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId,
          provider,
          externalAccountId: externalAccountId || undefined,
          status: "CONNECTED",
          accessToken: accessToken || undefined,
          refreshToken: refreshToken || undefined
        })
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? "Unable to save integration");
      }

      setExternalAccountId("");
      setAccessToken("");
      setRefreshToken("");
      setMessage("Integration saved. Refresh to view it in the table.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to save integration");
    } finally {
      setSubmitting(false);
    }
  }

  const isDisabled = workspaces.length === 0;

  return (
    <form className="stack" onSubmit={handleSubmit}>
      <label htmlFor="integration-workspace">Workspace</label>
      <select
        id="integration-workspace"
        value={workspaceId}
        onChange={(event) => setWorkspaceId(event.target.value)}
        disabled={isDisabled}
      >
        {workspaces.map((workspace) => (
          <option key={workspace.id} value={workspace.id}>
            {workspace.name}
          </option>
        ))}
      </select>

      <label htmlFor="integration-provider">Provider</label>
      <select
        id="integration-provider"
        value={provider}
        onChange={(event) => setProvider(event.target.value as "META" | "HUBSPOT")}
        disabled={isDisabled}
      >
        <option value="META">META</option>
        <option value="HUBSPOT">HUBSPOT</option>
      </select>

      {provider === "HUBSPOT" && workspaceId ? (
        <button
          type="button"
          disabled={isDisabled}
          onClick={() => {
            window.location.assign(`/api/integrations/hubspot/connect?workspaceId=${workspaceId}`);
          }}
        >
          Connect HubSpot OAuth
        </button>
      ) : null}

      <label htmlFor="external-account-id">External account ID (optional)</label>
      <input
        id="external-account-id"
        type="text"
        value={externalAccountId}
        onChange={(event) => setExternalAccountId(event.target.value)}
        disabled={isDisabled}
      />

      <label htmlFor="access-token">Access token (optional)</label>
      <input
        id="access-token"
        type="password"
        value={accessToken}
        onChange={(event) => setAccessToken(event.target.value)}
        disabled={isDisabled}
      />

      <label htmlFor="refresh-token">Refresh token (optional)</label>
      <input
        id="refresh-token"
        type="password"
        value={refreshToken}
        onChange={(event) => setRefreshToken(event.target.value)}
        disabled={isDisabled}
      />

      <button type="submit" disabled={submitting || isDisabled}>
        {submitting ? "Saving..." : "Save Integration"}
      </button>

      {message ? <p className="muted">{message}</p> : null}
    </form>
  );
}
