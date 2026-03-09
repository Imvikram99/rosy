import Link from "next/link";

import { createAttributionService } from "@/crm-sync/service-factory";
import { requireUser } from "@/lib/auth/require-user";
import { listUserWorkspaces } from "@/lib/repositories/workspace-repository";

export default async function AttributionPage({
  searchParams,
}: {
  searchParams: Promise<{ workspaceId?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const workspaces = await listUserWorkspaces(user.id);

  const selectedWorkspace =
    workspaces.find((workspace) => workspace.id === params.workspaceId) ?? workspaces[0] ?? null;

  const items = selectedWorkspace
    ? await createAttributionService().listItems(selectedWorkspace.id)
    : [];

  return (
    <section className="stack" style={{ gap: "1rem" }}>
      <section className="card stack">
        <h2>Attribution Trail</h2>
        <p className="muted">
          Track qualified Instagram interactions synced into HubSpot contacts and notes.
        </p>

        <form method="get" className="stack" style={{ maxWidth: "420px" }}>
          <label htmlFor="workspaceId">Workspace</label>
          <select id="workspaceId" name="workspaceId" defaultValue={selectedWorkspace?.id ?? ""}>
            {workspaces.map((workspace) => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name}
              </option>
            ))}
          </select>
          <button type="submit">Load Attribution</button>
        </form>
      </section>

      <section className="card stack">
        <h3>Records</h3>
        {selectedWorkspace ? null : (
          <p className="muted">Create a workspace first to view attribution records.</p>
        )}

        {selectedWorkspace && items.length === 0 ? (
          <p className="muted">
            No attribution records yet. Run a HubSpot sync on a qualified conversation item.
          </p>
        ) : null}

        {selectedWorkspace && items.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Conversation</th>
                <th>Intent</th>
                <th>CRM Contact</th>
                <th>CRM Note</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.attributionRecordId}>
                  <td>
                    <Link
                      href={`/app/attribution/${item.attributionRecordId}?workspaceId=${selectedWorkspace.id}`}
                    >
                      {item.conversationItemId}
                    </Link>
                  </td>
                  <td>{item.intentLabel}</td>
                  <td>{item.crmContactId || "-"}</td>
                  <td>{item.crmNoteId || "-"}</td>
                  <td>{item.attributionStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </section>
    </section>
  );
}
