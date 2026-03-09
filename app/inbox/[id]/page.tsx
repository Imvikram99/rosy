import Link from "next/link";
import { notFound } from "next/navigation";
import { AuditTimeline } from "../../../components/inbox/AuditTimeline";
import { ItemSummaryCard } from "../../../components/inbox/ItemSummaryCard";
import { requireUser } from "@/lib/auth/require-user";
import { workflowItemService } from "@/inbox/service";
import { getAllowedTransitions, statusLabels } from "@/inbox/workflowState";
import {
  listWorkspaceMembers,
  userHasWorkspaceAccess,
} from "@/lib/repositories/workspace-repository";
import { assignItemAction, manualTakeoverAction, transitionStatusAction } from "../actions";

interface InboxItemDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ workspaceId?: string }>;
}

export default async function InboxItemDetailPage(
  props: InboxItemDetailPageProps,
) {
  const user = await requireUser();
  const { id } = await props.params;
  const { workspaceId } = await props.searchParams;

  if (!workspaceId || !(await userHasWorkspaceAccess(user.id, workspaceId))) {
    notFound();
  }

  const detail = await workflowItemService.getItemDetail(workspaceId, id);

  if (!detail) {
    notFound();
  }

  const operators = await listWorkspaceMembers(workspaceId);
  const allowedTransitions = getAllowedTransitions(detail.item.status);
  const isClosed = detail.item.status === "closed";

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
      <header style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
        <Link
          href={`/inbox?workspaceId=${workspaceId}`}
          style={{ color: "#1D4ED8", textDecoration: "none", fontWeight: 600 }}
        >
          Back to Inbox
        </Link>
        <h1 style={{ margin: 0, color: "#0F172A" }}>Conversation Item Detail</h1>
      </header>

      <ItemSummaryCard item={detail.item} />

      <section
        style={{
          border: "1px solid #E2E8F0",
          borderRadius: "10px",
          padding: "16px",
          background: "#FFFFFF",
          display: "grid",
          gap: "16px",
        }}
      >
        <h3 style={{ margin: 0, color: "#0F172A" }}>Operator actions</h3>

        <form
          action={assignItemAction}
          style={{
            border: "1px solid #E2E8F0",
            borderRadius: "8px",
            padding: "12px",
            display: "grid",
            gap: "10px",
          }}
        >
          <strong>Assignment</strong>
          <input type="hidden" name="workspaceId" value={workspaceId} />
          <input type="hidden" name="conversationItemId" value={detail.item.id} />

          <label style={{ display: "grid", gap: "4px" }}>
            <span style={{ color: "#334155", fontSize: "12px" }}>Assignee</span>
            <select
              name="assigneeUserId"
              defaultValue={detail.item.assignedUserId ?? operators[0]?.id ?? user.id}
            >
              {operators.map((operator) => (
                <option key={operator.id} value={operator.id}>
                  {operator.name ?? operator.email}
                </option>
              ))}
            </select>
          </label>

          <button
            type="submit"
            disabled={isClosed}
            style={{
              width: "fit-content",
              border: "none",
              borderRadius: "8px",
              background: isClosed ? "#94A3B8" : "#1D4ED8",
              color: "#FFFFFF",
              padding: "8px 12px",
              fontWeight: 600,
            }}
          >
            Save assignment
          </button>
        </form>

        <form
          action={manualTakeoverAction}
          style={{
            border: "1px solid #E2E8F0",
            borderRadius: "8px",
            padding: "12px",
            display: "grid",
            gap: "10px",
          }}
        >
          <strong>Manual takeover</strong>
          <input type="hidden" name="workspaceId" value={workspaceId} />
          <input type="hidden" name="conversationItemId" value={detail.item.id} />

          <label style={{ display: "grid", gap: "4px" }}>
            <span style={{ color: "#334155", fontSize: "12px" }}>Reason (optional)</span>
            <input
              type="text"
              name="reason"
              placeholder="Escalated for sensitive handling"
              style={{ border: "1px solid #CBD5E1", borderRadius: "8px", padding: "8px 10px" }}
            />
          </label>

          <button
            type="submit"
            disabled={isClosed}
            style={{
              width: "fit-content",
              border: "none",
              borderRadius: "8px",
              background: isClosed ? "#94A3B8" : "#0F766E",
              color: "#FFFFFF",
              padding: "8px 12px",
              fontWeight: 600,
            }}
          >
            Mark manual takeover
          </button>
        </form>

        <form
          action={transitionStatusAction}
          style={{
            border: "1px solid #E2E8F0",
            borderRadius: "8px",
            padding: "12px",
            display: "grid",
            gap: "10px",
          }}
        >
          <strong>State transition</strong>
          <input type="hidden" name="workspaceId" value={workspaceId} />
          <input type="hidden" name="conversationItemId" value={detail.item.id} />

          <label style={{ display: "grid", gap: "4px" }}>
            <span style={{ color: "#334155", fontSize: "12px" }}>Next status</span>
            <select
              name="nextStatus"
              defaultValue={allowedTransitions.length > 0 ? allowedTransitions[0] : detail.item.status}
              disabled={allowedTransitions.length === 0}
            >
              {allowedTransitions.map((status) => (
                <option key={status} value={status}>
                  {statusLabels[status]}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: "grid", gap: "4px" }}>
            <span style={{ color: "#334155", fontSize: "12px" }}>Reason (optional)</span>
            <input
              type="text"
              name="reason"
              placeholder="Explain why this state changed"
              style={{ border: "1px solid #CBD5E1", borderRadius: "8px", padding: "8px 10px" }}
            />
          </label>

          <button
            type="submit"
            disabled={allowedTransitions.length === 0}
            style={{
              width: "fit-content",
              border: "none",
              borderRadius: "8px",
              background: allowedTransitions.length === 0 ? "#94A3B8" : "#7C3AED",
              color: "#FFFFFF",
              padding: "8px 12px",
              fontWeight: 600,
            }}
          >
            Update status
          </button>
        </form>
      </section>

      <AuditTimeline events={detail.timeline} />
    </main>
  );
}
