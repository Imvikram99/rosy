import Link from "next/link";
import { getOperatorName } from "@/inbox/operators";
import type { ConversationItem } from "@/inbox/types";
import { formatIntentLabel } from "@/inbox/workflowState";
import { StatusBadge } from "./StatusBadge";

interface InboxTableProps {
  workspaceId: string;
  items: ConversationItem[];
}

export function InboxTable(props: InboxTableProps) {
  if (props.items.length === 0) {
    return (
      <div
        style={{
          border: "1px solid #E2E8F0",
          borderRadius: "10px",
          padding: "20px",
          background: "#FFFFFF",
          color: "#334155",
        }}
      >
        No inbox items match the selected filters.
      </div>
    );
  }

  return (
    <div
      style={{
        border: "1px solid #E2E8F0",
        borderRadius: "10px",
        overflowX: "auto",
        background: "#FFFFFF",
      }}
    >
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "980px" }}>
        <thead>
          <tr style={{ background: "#F8FAFC", textAlign: "left" }}>
            <th style={{ padding: "12px", borderBottom: "1px solid #E2E8F0" }}>Item</th>
            <th style={{ padding: "12px", borderBottom: "1px solid #E2E8F0" }}>Status</th>
            <th style={{ padding: "12px", borderBottom: "1px solid #E2E8F0" }}>Priority</th>
            <th style={{ padding: "12px", borderBottom: "1px solid #E2E8F0" }}>Intent</th>
            <th style={{ padding: "12px", borderBottom: "1px solid #E2E8F0" }}>Assigned</th>
            <th style={{ padding: "12px", borderBottom: "1px solid #E2E8F0" }}>Source</th>
            <th style={{ padding: "12px", borderBottom: "1px solid #E2E8F0" }}>Last action</th>
          </tr>
        </thead>
        <tbody>
          {props.items.map((item) => (
            <tr key={item.id}>
              <td style={{ padding: "12px", borderBottom: "1px solid #F1F5F9", maxWidth: "300px" }}>
                <Link
                  href={`/inbox/${item.id}?workspaceId=${props.workspaceId}`}
                  style={{ color: "#1D4ED8", textDecoration: "none", fontWeight: 600 }}
                >
                  {item.id}
                </Link>
                <div style={{ color: "#64748B", fontSize: "12px", marginTop: "4px" }}>
                  {item.contentSnapshot}
                </div>
              </td>
              <td style={{ padding: "12px", borderBottom: "1px solid #F1F5F9" }}>
                <StatusBadge kind="status" value={item.status} />
              </td>
              <td style={{ padding: "12px", borderBottom: "1px solid #F1F5F9" }}>
                <StatusBadge kind="priority" value={item.priority} />
              </td>
              <td style={{ padding: "12px", borderBottom: "1px solid #F1F5F9" }}>
                <div>{formatIntentLabel(item.intentLabel)}</div>
                <div style={{ color: "#64748B", fontSize: "12px" }}>
                  {item.intentConfidence === null ? "N/A" : `${Math.round(item.intentConfidence * 100)}%`}
                </div>
              </td>
              <td style={{ padding: "12px", borderBottom: "1px solid #F1F5F9" }}>
                {getOperatorName(item.assignedUserId)}
              </td>
              <td style={{ padding: "12px", borderBottom: "1px solid #F1F5F9" }}>
                <div>{item.sourceAccount}</div>
                <div style={{ color: "#64748B", fontSize: "12px" }}>{item.eventType}</div>
              </td>
              <td style={{ padding: "12px", borderBottom: "1px solid #F1F5F9", color: "#334155" }}>
                {new Date(item.lastActionAt).toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
