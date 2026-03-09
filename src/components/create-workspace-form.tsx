"use client";

import { FormEvent, useState } from "react";

export function CreateWorkspaceForm() {
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setMessage(null);

    try {
      const response = await fetch("/api/workspaces", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ name })
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? "Unable to create workspace");
      }

      setName("");
      setMessage("Workspace created. Refresh to view it in the table.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to create workspace");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="stack" onSubmit={handleSubmit}>
      <label htmlFor="workspace-name">Workspace name</label>
      <input
        id="workspace-name"
        type="text"
        value={name}
        required
        onChange={(event) => setName(event.target.value)}
      />

      <button type="submit" disabled={submitting}>
        {submitting ? "Creating..." : "Create Workspace"}
      </button>

      {message ? <p className="muted">{message}</p> : null}
    </form>
  );
}
