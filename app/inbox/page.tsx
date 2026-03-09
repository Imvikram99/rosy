import { requireUser } from "@/lib/auth/require-user";
import { listUserWorkspaces } from "@/lib/repositories/workspace-repository";
import { InboxFilters } from "../../components/inbox/InboxFilters";
import { InboxTable } from "../../components/inbox/InboxTable";
import { workflowItemService } from "@/inbox/service";
import type { InboxListFilters } from "@/inbox/types";
import {
  isIntentLabel,
  isConversationItemPriority,
  isConversationItemStatus,
} from "@/inbox/workflowState";

interface InboxPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function firstValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }

  return value;
}

export default async function InboxPage(props: InboxPageProps) {
  const user = await requireUser();
  const searchParams = (await props.searchParams) ?? {};
  const workspaces = await listUserWorkspaces(user.id);
  const workspaceIdParam = firstValue(searchParams.workspaceId);
  const selectedWorkspace =
    workspaces.find((workspace) => workspace.id === workspaceIdParam) ?? workspaces[0] ?? null;
  const statusParam = firstValue(searchParams.status);
  const priorityParam = firstValue(searchParams.priority);
  const intentParam = firstValue(searchParams.intentLabel);
  const minConfidenceParam = firstValue(searchParams.minConfidence);

  const filters: InboxListFilters = {};

  if (statusParam && statusParam !== "all" && isConversationItemStatus(statusParam)) {
    filters.status = statusParam;
  }

  if (priorityParam && priorityParam !== "all" && isConversationItemPriority(priorityParam)) {
    filters.priority = priorityParam;
  }

  if (intentParam && intentParam !== "all" && isIntentLabel(intentParam)) {
    filters.intentLabel = intentParam;
  }

  if (minConfidenceParam && minConfidenceParam !== "all") {
    const parsed = Number(minConfidenceParam);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
      filters.minConfidence = parsed;
    }
  }

  const items = selectedWorkspace
    ? await workflowItemService.listItems(selectedWorkspace.id, filters)
    : [];
  const failedCount = items.filter((item) => item.status === "failed").length;

  return (
    <main
      style={{
        padding: "24px",
        background: "#F1F5F9",
        minHeight: "100vh",
        display: "grid",
        gap: "16px",
      }}
    >
      <header>
        <h1 style={{ margin: 0, color: "#0F172A" }}>Operator Inbox</h1>
        <p style={{ marginTop: "6px", color: "#475569" }}>
          Review conversation items, triage workflow state, and recover failed workflow runs.
        </p>
        <p style={{ marginTop: "6px", color: "#7C2D12", fontWeight: 600 }}>
          Failed items in current view: {failedCount}
        </p>
      </header>

      {selectedWorkspace ? (
        <form method="GET" action="/inbox" style={{ display: "grid", gap: "6px", maxWidth: "360px" }}>
          <label htmlFor="workspaceId" style={{ color: "#334155", fontSize: "12px", fontWeight: 600 }}>
            Workspace
          </label>
          <select
            id="workspaceId"
            name="workspaceId"
            defaultValue={selectedWorkspace.id}
            style={{ border: "1px solid #CBD5E1", borderRadius: "8px", padding: "8px 10px" }}
          >
            {workspaces.map((workspace) => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            style={{
              width: "fit-content",
              border: "none",
              background: "#0F766E",
              color: "#FFFFFF",
              borderRadius: "8px",
              padding: "8px 14px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Load workspace
          </button>
        </form>
      ) : (
        <div
          style={{
            border: "1px solid #E2E8F0",
            borderRadius: "10px",
            padding: "20px",
            background: "#FFFFFF",
            color: "#334155",
          }}
        >
          Create a workspace first to view inbox items.
        </div>
      )}

      <InboxFilters
        workspaceId={selectedWorkspace?.id ?? ""}
        currentStatus={statusParam}
        currentPriority={priorityParam}
        currentIntent={intentParam}
        currentMinConfidence={minConfidenceParam}
      />
      <InboxTable workspaceId={selectedWorkspace?.id ?? ""} items={items} />
    </main>
  );
}
