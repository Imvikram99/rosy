import { getOperatorName } from "@/inbox/operators";
import type { ConversationItem } from "@/inbox/types";
import { formatIntentLabel } from "@/inbox/workflowState";
import { StatusBadge } from "./StatusBadge";

interface ItemSummaryCardProps {
  item: ConversationItem;
}

function row(label: string, value: string) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "160px 1fr", gap: "8px" }}>
      <div style={{ color: "#64748B" }}>{label}</div>
      <div style={{ color: "#0F172A" }}>{value}</div>
    </div>
  );
}

export function ItemSummaryCard(props: ItemSummaryCardProps) {
  const { item } = props;

  return (
    <section
      style={{
        border: "1px solid #E2E8F0",
        borderRadius: "10px",
        padding: "16px",
        background: "#FFFFFF",
        display: "grid",
        gap: "12px",
      }}
    >
      <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, fontSize: "18px", color: "#0F172A" }}>{item.id}</h2>
        <StatusBadge kind="status" value={item.status} />
        <StatusBadge kind="priority" value={item.priority} />
      </div>

      {row("Intent", formatIntentLabel(item.intentLabel))}
      {row(
        "Intent confidence",
        item.intentConfidence === null ? "N/A" : `${Math.round(item.intentConfidence * 100)}%`,
      )}
      {row("Assigned", getOperatorName(item.assignedUserId))}
      {row("Requires approval", item.requiresApproval ? "Yes" : "No")}
      {row("Workflow run state", item.workflowRunState)}
      {row("Source account", item.sourceAccount)}
      {row("Event type", item.eventType)}
      {row("Occurred at", new Date(item.occurredAt).toLocaleString())}
      {row("External thread", item.externalThreadId)}
      {row("External message", item.externalMessageId)}

      <div style={{ display: "grid", gap: "6px" }}>
        <div style={{ color: "#64748B" }}>Content snapshot</div>
        <div
          style={{
            background: "#F8FAFC",
            border: "1px solid #E2E8F0",
            borderRadius: "8px",
            padding: "12px",
            color: "#0F172A",
          }}
        >
          {item.contentSnapshot}
        </div>
      </div>
    </section>
  );
}
