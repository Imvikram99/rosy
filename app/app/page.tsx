import { CreateIntegrationForm } from "@/components/create-integration-form";
import { CreateWorkspaceForm } from "@/components/create-workspace-form";
import { requireUser } from "@/lib/auth/require-user";
import { listUserWorkspaces } from "@/lib/repositories/workspace-repository";

export default async function AppDashboardPage() {
  const user = await requireUser();
  const workspaces = await listUserWorkspaces(user.id);

  return (
    <section className="stack" style={{ gap: "1rem" }}>
      <div className="grid">
        <section className="card stack">
          <h2>Create Workspace</h2>
          <CreateWorkspaceForm />
        </section>

        <section className="card stack">
          <h2>Connect Integration</h2>
          <CreateIntegrationForm
            workspaces={workspaces.map((workspace) => ({
              id: workspace.id,
              name: workspace.name
            }))}
          />
        </section>
      </div>

      <section className="card stack">
        <h2>Workspace Records</h2>
        {workspaces.length === 0 ? (
          <p className="muted">No workspaces yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Workspace</th>
                <th>ID</th>
                <th>Integration Count</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {workspaces.map((workspace) => (
                <tr key={workspace.id}>
                  <td>{workspace.name}</td>
                  <td>{workspace.id}</td>
                  <td>{workspace.integrationConnections.length}</td>
                  <td>{workspace.updatedAt.toISOString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card stack">
        <h2>Integration Records</h2>
        {workspaces.flatMap((workspace) => workspace.integrationConnections).length === 0 ? (
          <p className="muted">No integrations yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Workspace</th>
                <th>Provider</th>
                <th>Status</th>
                <th>External Account</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {workspaces.flatMap((workspace) =>
                workspace.integrationConnections.map((integration) => (
                  <tr key={integration.id}>
                    <td>{workspace.name}</td>
                    <td>{integration.provider}</td>
                    <td>{integration.status}</td>
                    <td>{integration.externalAccountId ?? "-"}</td>
                    <td>{integration.updatedAt.toISOString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </section>
    </section>
  );
}
