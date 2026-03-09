import type { ConversationItemPriority, ConversationItemStatus } from "@/inbox/types";
import { priorityLabels, statusLabels } from "@/inbox/workflowState";

interface StatusBadgeProps {
  kind: "status" | "priority";
  value: ConversationItemStatus | ConversationItemPriority;
}

function colorsForStatus(status: ConversationItemStatus): { background: string; color: string } {
  switch (status) {
    case "failed":
      return { background: "#FFE7E7", color: "#9E2020" };
    case "manual_review":
    case "awaiting_approval":
      return { background: "#FFF5E0", color: "#7A4B00" };
    case "crm_synced":
    case "closed":
      return { background: "#E8F7EF", color: "#146C43" };
    default:
      return { background: "#EDF2FF", color: "#243B7A" };
  }
}

function colorsForPriority(priority: ConversationItemPriority): { background: string; color: string } {
  switch (priority) {
    case "urgent":
      return { background: "#FFE2E2", color: "#9D1E1E" };
    case "high":
      return { background: "#FFF0D8", color: "#8C4B00" };
    case "medium":
      return { background: "#EAF2FF", color: "#1F417D" };
    case "low":
      return { background: "#EDF2F7", color: "#334155" };
    default:
      return { background: "#EDF2F7", color: "#334155" };
  }
}

export function StatusBadge(props: StatusBadgeProps) {
  if (props.kind === "status") {
    const status = props.value as ConversationItemStatus;
    const colors = colorsForStatus(status);

    return (
      <span
        style={{
          background: colors.background,
          color: colors.color,
          padding: "3px 10px",
          borderRadius: "999px",
          fontSize: "12px",
          fontWeight: 600,
          display: "inline-block",
        }}
      >
        {statusLabels[status]}
      </span>
    );
  }

  const priority = props.value as ConversationItemPriority;
  const colors = colorsForPriority(priority);

  return (
    <span
      style={{
        background: colors.background,
        color: colors.color,
        padding: "3px 10px",
        borderRadius: "999px",
        fontSize: "12px",
        fontWeight: 600,
        display: "inline-block",
      }}
    >
      {priorityLabels[priority]}
    </span>
  );
}
