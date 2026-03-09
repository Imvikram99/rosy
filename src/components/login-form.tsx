"use client";

import { FormEvent, useState } from "react";

type LoginState = {
  email: string;
  name: string;
};

export function LoginForm() {
  const [state, setState] = useState<LoginState>({
    email: "",
    name: ""
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/dev-login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(state)
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? "Unable to create session");
      }

      window.location.href = "/app";
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unknown error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="stack" onSubmit={handleSubmit}>
      <label htmlFor="email">Email</label>
      <input
        id="email"
        type="email"
        required
        value={state.email}
        onChange={(event) => setState((current) => ({ ...current, email: event.target.value }))}
      />

      <label htmlFor="name">Name (optional)</label>
      <input
        id="name"
        type="text"
        value={state.name}
        onChange={(event) => setState((current) => ({ ...current, name: event.target.value }))}
      />

      {error ? <p className="error">{error}</p> : null}

      <button type="submit" disabled={submitting}>
        {submitting ? "Signing in..." : "Continue"}
      </button>
    </form>
  );
}
