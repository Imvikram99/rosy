import Link from "next/link";
import { notFound } from "next/navigation";

import { createAttributionService } from "@/crm-sync/service-factory";
import { requireUser } from "@/lib/auth/require-user";
import { userHasWorkspaceAccess } from "@/lib/repositories/workspace-repository";

export default async function AttributionDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ workspaceId?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const { workspaceId } = await searchParams;

  if (!workspaceId) {
    notFound();
  }

  if (!(await userHasWorkspaceAccess(user.id, workspaceId))) {
    notFound();
  }

  const item = await createAttributionService().getItemById(workspaceId, id);
  if (!item) {
    notFound();
  }

  return (
    <section className="stack" style={{ gap: "1rem" }}>
      <section className="card stack">
        <h2>Attribution Detail</h2>
        <p className="muted">Conversation Item: {item.conversationItemId}</p>
        <p className="muted">Intent: {item.intentLabel}</p>
        <p className="muted">Source Event: {item.sourceEventType}</p>
        <p className="muted">HubSpot Contact: {item.crmContactId || "-"}</p>
        <p className="muted">HubSpot Note: {item.crmNoteId || "-"}</p>
        <p className="muted">Status: {item.attributionStatus}</p>
        <p>{item.sourceTextSnapshot || "No source text snapshot available."}</p>
        <Link href={`/app/attribution?workspaceId=${workspaceId}`}>Back to Attribution List</Link>
      </section>

      <section className="card stack">
        <h3>CRM Sync Records</h3>
        {item.syncRecords.length === 0 ? (
          <p className="muted">No CRM sync records found.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Operation</th>
                <th>Object</th>
                <th>Object ID</th>
                <th>Status</th>
                <th>Error</th>
              </tr>
            </thead>
            <tbody>
              {item.syncRecords.map((record, index) => (
                <tr key={`${record.operation}-${record.targetObjectId}-${index}`}>
                  <td>{record.operation}</td>
                  <td>{record.targetObjectType}</td>
                  <td>{record.targetObjectId || "-"}</td>
                  <td>{record.status}</td>
                  <td>{record.errorMessage || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card stack">
        <h3>Audit Trail</h3>
        {item.auditTrail.length === 0 ? (
          <p className="muted">No audit events found.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Event</th>
                <th>Actor</th>
                <th>Metadata</th>
              </tr>
            </thead>
            <tbody>
              {item.auditTrail.map((event, index) => (
                <tr key={`${event.createdAt}-${event.eventName}-${index}`}>
                  <td>{event.createdAt}</td>
                  <td>{event.eventName}</td>
                  <td>
                    {event.actorType}:{event.actorId}
                  </td>
                  <td>
                    <pre style={{ margin: 0 }}>{JSON.stringify(event.metadataJson, null, 2)}</pre>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </section>
  );
}
