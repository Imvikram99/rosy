import { getOperatorName } from "@/inbox/operators";
import type { AuditTimelineEvent } from "@/inbox/types";

interface AuditTimelineProps {
  events: AuditTimelineEvent[];
}

export function AuditTimeline(props: AuditTimelineProps) {
  return (
    <section
      style={{
        border: "1px solid #E2E8F0",
        borderRadius: "10px",
        padding: "16px",
        background: "#FFFFFF",
      }}
    >
      <h3 style={{ marginTop: 0, marginBottom: "12px", color: "#0F172A" }}>Timeline and audit events</h3>
      {props.events.length === 0 ? (
        <div style={{ color: "#64748B" }}>No timeline entries available.</div>
      ) : (
        <ol style={{ margin: 0, paddingLeft: "20px", display: "grid", gap: "12px" }}>
          {props.events.map((event) => (
            <li key={event.id} style={{ color: "#0F172A" }}>
              <div style={{ fontWeight: 600 }}>{event.eventName}</div>
              <div style={{ marginTop: "4px", color: "#334155" }}>{event.message}</div>
              <div style={{ marginTop: "4px", color: "#64748B", fontSize: "12px" }}>
                Actor: {event.actorId ? getOperatorName(event.actorId) : "System"}
              </div>
              <div style={{ marginTop: "2px", color: "#64748B", fontSize: "12px" }}>
                {new Date(event.createdAt).toLocaleString()}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
