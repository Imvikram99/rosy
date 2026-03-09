import {
  conversationItemPriorities,
  conversationItemStatuses,
  intentLabelOptions,
  priorityLabels,
  statusLabels,
} from "@/inbox/workflowState";

interface InboxFiltersProps {
  workspaceId: string;
  currentStatus?: string;
  currentPriority?: string;
  currentIntent?: string;
  currentMinConfidence?: string;
}

export function InboxFilters(props: InboxFiltersProps) {
  return (
    <form
      method="GET"
      action="/inbox"
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "12px",
        alignItems: "end",
        marginBottom: "16px",
      }}
    >
      <input type="hidden" name="workspaceId" value={props.workspaceId} />

      <label style={{ display: "flex", flexDirection: "column", gap: "6px", minWidth: "180px" }}>
        <span style={{ fontSize: "12px", fontWeight: 600, color: "#334155" }}>Status</span>
        <select
          name="status"
          defaultValue={props.currentStatus ?? "all"}
          style={{ border: "1px solid #CBD5E1", borderRadius: "8px", padding: "8px 10px" }}
        >
          <option value="all">All statuses</option>
          {conversationItemStatuses.map((status) => (
            <option key={status} value={status}>
              {statusLabels[status]}
            </option>
          ))}
        </select>
      </label>

      <label style={{ display: "flex", flexDirection: "column", gap: "6px", minWidth: "180px" }}>
        <span style={{ fontSize: "12px", fontWeight: 600, color: "#334155" }}>Priority</span>
        <select
          name="priority"
          defaultValue={props.currentPriority ?? "all"}
          style={{ border: "1px solid #CBD5E1", borderRadius: "8px", padding: "8px 10px" }}
        >
          <option value="all">All priorities</option>
          {conversationItemPriorities.map((priority) => (
            <option key={priority} value={priority}>
              {priorityLabels[priority]}
            </option>
          ))}
        </select>
      </label>

      <label style={{ display: "flex", flexDirection: "column", gap: "6px", minWidth: "200px" }}>
        <span style={{ fontSize: "12px", fontWeight: 600, color: "#334155" }}>Intent</span>
        <select
          name="intentLabel"
          defaultValue={props.currentIntent ?? "all"}
          style={{ border: "1px solid #CBD5E1", borderRadius: "8px", padding: "8px 10px" }}
        >
          <option value="all">All intents</option>
          {intentLabelOptions.map((intent) => (
            <option key={intent.value} value={intent.value}>
              {intent.label}
            </option>
          ))}
        </select>
      </label>

      <label style={{ display: "flex", flexDirection: "column", gap: "6px", minWidth: "180px" }}>
        <span style={{ fontSize: "12px", fontWeight: 600, color: "#334155" }}>
          Min confidence
        </span>
        <select
          name="minConfidence"
          defaultValue={props.currentMinConfidence ?? "all"}
          style={{ border: "1px solid #CBD5E1", borderRadius: "8px", padding: "8px 10px" }}
        >
          <option value="all">Any confidence</option>
          <option value="0.9">90%+</option>
          <option value="0.75">75%+</option>
          <option value="0.6">60%+</option>
          <option value="0.4">40%+</option>
        </select>
      </label>

      <button
        type="submit"
        style={{
          border: "none",
          background: "#1D4ED8",
          color: "#FFFFFF",
          borderRadius: "8px",
          padding: "8px 14px",
          fontWeight: 600,
          cursor: "pointer",
        }}
      >
        Apply filters
      </button>
    </form>
  );
}
