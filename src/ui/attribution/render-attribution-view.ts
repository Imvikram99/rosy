import type { AttributionDetail, AttributionListItem } from '../../services/attribution-service';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function renderStyles(): string {
  return `
<style>
  :root {
    --bg: #f8f5ef;
    --panel: #ffffff;
    --text: #1f2937;
    --muted: #6b7280;
    --line: #e5e7eb;
    --accent: #0f766e;
    --accent-soft: #ccfbf1;
    --danger: #b91c1c;
  }

  body {
    margin: 0;
    font-family: "IBM Plex Sans", "Avenir Next", "Segoe UI", sans-serif;
    background: radial-gradient(circle at 20% 20%, #fef3c7 0, var(--bg) 55%);
    color: var(--text);
    padding: 24px;
  }

  h1, h2 {
    font-family: "Space Grotesk", "Helvetica Neue", sans-serif;
    margin: 0 0 16px;
  }

  .panel {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 16px;
    box-shadow: 0 12px 24px rgba(17, 24, 39, 0.06);
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }

  th, td {
    text-align: left;
    border-bottom: 1px solid var(--line);
    padding: 10px 8px;
    font-size: 14px;
  }

  th {
    color: var(--muted);
    font-weight: 600;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    font-size: 11px;
  }

  .badge {
    display: inline-flex;
    align-items: center;
    border-radius: 999px;
    padding: 3px 8px;
    font-size: 12px;
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }

  .badge.failed {
    background: #fee2e2;
    color: var(--danger);
  }

  .muted {
    color: var(--muted);
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 14px;
  }

  .pre {
    white-space: pre-wrap;
    word-break: break-word;
    margin: 0;
  }

  @media (max-width: 720px) {
    body {
      padding: 12px;
    }

    th:nth-child(3), td:nth-child(3),
    th:nth-child(4), td:nth-child(4) {
      display: none;
    }
  }
</style>`;
}

export function renderAttributionListPage(items: AttributionListItem[]): string {
  const rows = items
    .map(
      (item) => `
<tr>
  <td><a href="/attribution/${escapeHtml(item.attributionRecordId)}">${escapeHtml(item.conversationItemId)}</a></td>
  <td>${escapeHtml(item.intentLabel)}</td>
  <td>${escapeHtml(item.crmContactId)}</td>
  <td>${escapeHtml(item.crmNoteId ?? '-')}</td>
  <td>
    <span class="badge ${item.attributionStatus === 'failed' ? 'failed' : ''}">
      ${escapeHtml(item.attributionStatus)}
    </span>
  </td>
</tr>`,
    )
    .join('');

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Attribution Trail</title>
  ${renderStyles()}
</head>
<body>
  <h1>Attribution Trail</h1>
  <p class="muted">Instagram interactions synced to HubSpot with traceability records.</p>
  <section class="panel">
    <table>
      <thead>
        <tr>
          <th>Conversation</th>
          <th>Intent</th>
          <th>HubSpot Contact</th>
          <th>HubSpot Note</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>${rows || '<tr><td colspan="5" class="muted">No attribution records yet.</td></tr>'}</tbody>
    </table>
  </section>
</body>
</html>`;
}

export function renderAttributionDetailPage(item: AttributionDetail): string {
  const syncRows = item.syncRecords
    .map(
      (record) => `
<tr>
  <td>${escapeHtml(record.operation)}</td>
  <td>${escapeHtml(record.targetObjectType)}</td>
  <td>${escapeHtml(record.targetObjectId || '-')}</td>
  <td>${escapeHtml(record.status)}</td>
  <td>${escapeHtml(record.errorMessage ?? '-')}</td>
</tr>`,
    )
    .join('');

  const auditRows = item.auditTrail
    .map(
      (event) => `
<tr>
  <td>${escapeHtml(event.createdAt)}</td>
  <td>${escapeHtml(event.eventName)}</td>
  <td>${escapeHtml(event.actorType)}</td>
  <td><pre class="pre">${escapeHtml(JSON.stringify(event.metadataJson, null, 2))}</pre></td>
</tr>`,
    )
    .join('');

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Attribution ${escapeHtml(item.attributionRecordId)}</title>
  ${renderStyles()}
</head>
<body>
  <h1>Attribution Detail</h1>
  <div class="grid">
    <section class="panel">
      <h2>Source</h2>
      <p class="muted">Conversation: ${escapeHtml(item.conversationItemId)}</p>
      <p class="muted">Event: ${escapeHtml(item.sourceEventType)}</p>
      <p class="muted">Intent: ${escapeHtml(item.intentLabel)}</p>
      <p class="pre">${escapeHtml(item.sourceTextSnapshot)}</p>
    </section>
    <section class="panel">
      <h2>CRM</h2>
      <p class="muted">HubSpot Contact: ${escapeHtml(item.crmContactId)}</p>
      <p class="muted">HubSpot Note: ${escapeHtml(item.crmNoteId ?? '-')}</p>
      <p>
        <span class="badge ${item.attributionStatus === 'failed' ? 'failed' : ''}">
          ${escapeHtml(item.attributionStatus)}
        </span>
      </p>
    </section>
  </div>

  <section class="panel" style="margin-top: 14px;">
    <h2>CRM Sync Records</h2>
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
      <tbody>${syncRows || '<tr><td colspan="5" class="muted">No sync records.</td></tr>'}</tbody>
    </table>
  </section>

  <section class="panel" style="margin-top: 14px;">
    <h2>Audit Trail</h2>
    <table>
      <thead>
        <tr>
          <th>Time</th>
          <th>Event</th>
          <th>Actor</th>
          <th>Metadata</th>
        </tr>
      </thead>
      <tbody>${auditRows || '<tr><td colspan="4" class="muted">No audit events.</td></tr>'}</tbody>
    </table>
  </section>
</body>
</html>`;
}
