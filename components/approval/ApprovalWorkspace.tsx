"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { ApprovalComposer } from "@/modules/intent-approval/ui/ApprovalComposer";
import { ApprovalQueue } from "@/modules/intent-approval/ui/ApprovalQueue";
import type {
  ApprovalQueueItem,
  BrandVoiceSettings,
  IntentLabel,
  ReplyTemplate,
} from "@/modules/intent-approval/domain/types";

const DEFAULT_WORKSPACE_ID = "ws_demo";

type ApiResponse<T> = {
  data?: T;
  error?: string;
};

interface QueuePayload {
  items: ApprovalQueueItem[];
}

async function readApi<T>(input: RequestInfo, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const payload = (await response.json()) as ApiResponse<T>;

  if (!response.ok || payload.error) {
    throw new Error(payload.error ?? `Request failed with status ${response.status}`);
  }

  if (!payload.data) {
    throw new Error("Missing response payload.");
  }

  return payload.data;
}

export function ApprovalWorkspace() {
  const [queueItems, setQueueItems] = useState<ApprovalQueueItem[]>([]);
  const [selectedConversationItemId, setSelectedConversationItemId] = useState<string | undefined>(
    undefined,
  );
  const [brandVoice, setBrandVoice] = useState<BrandVoiceSettings | null>(null);
  const [templates, setTemplates] = useState<ReplyTemplate[]>([]);
  const [pendingItemId, setPendingItemId] = useState("ia_1001");
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateBody, setNewTemplateBody] = useState("");
  const [newTemplateIntent, setNewTemplateIntent] =
    useState<IntentLabel>("price_inquiry");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedItem = useMemo(() => {
    if (!selectedConversationItemId) {
      return queueItems[0] ?? null;
    }

    return (
      queueItems.find((item) => item.conversationItem.id === selectedConversationItemId) ??
      queueItems[0] ??
      null
    );
  }, [queueItems, selectedConversationItemId]);

  const workspaceQuery = `workspaceId=${DEFAULT_WORKSPACE_ID}`;

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const queue = await readApi<QueuePayload>(`/api/approval/queue?${workspaceQuery}`);
      setQueueItems(queue.items);
      if (queue.items.length > 0) {
        setSelectedConversationItemId((current) => current ?? queue.items[0].conversationItem.id);
      }
    } finally {
      setLoading(false);
    }
  }, [workspaceQuery]);

  const loadSettings = useCallback(async () => {
    const [voice, templateList] = await Promise.all([
      readApi<BrandVoiceSettings>(`/api/approval/settings/brand-voice?${workspaceQuery}`),
      readApi<ReplyTemplate[]>(`/api/approval/templates?${workspaceQuery}`),
    ]);

    setBrandVoice(voice);
    setTemplates(templateList);
  }, [workspaceQuery]);

  const runTask = useCallback(
    async (task: () => Promise<void>, successMessage: string) => {
      setBusy(true);
      setError(null);
      setNotice(null);

      try {
        await task();
        await Promise.all([loadQueue(), loadSettings()]);
        setNotice(successMessage);
      } catch (taskError) {
        setError(taskError instanceof Error ? taskError.message : String(taskError));
      } finally {
        setBusy(false);
      }
    },
    [loadQueue, loadSettings],
  );

  useEffect(() => {
    void runTask(async () => {
      await Promise.all([loadQueue(), loadSettings()]);
    }, "Approval data loaded.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onApprove = useCallback(
    async (conversationItemId: string) => {
      await runTask(async () => {
        await readApi<{ conversationItemId: string; status: string }>(
          `/api/approval/items/${conversationItemId}/approve?${workspaceQuery}`,
          {
            method: "POST",
            body: JSON.stringify({ actorUserId: "op_maya" }),
          },
        );
      }, "Draft approved and sent.");
    },
    [runTask, workspaceQuery],
  );

  const onEditAndSend = useCallback(
    async (conversationItemId: string, editedText: string) => {
      await runTask(async () => {
        await readApi<{ conversationItemId: string; status: string }>(
          `/api/approval/items/${conversationItemId}/edit-and-send?${workspaceQuery}`,
          {
            method: "POST",
            body: JSON.stringify({
              actorUserId: "op_maya",
              editedText,
              reason: "Edited in approval workspace",
            }),
          },
        );
      }, "Edited response sent.");
    },
    [runTask, workspaceQuery],
  );

  const onReject = useCallback(
    async (conversationItemId: string, reason: string) => {
      await runTask(async () => {
        await readApi<{ conversationItemId: string; status: string }>(
          `/api/approval/items/${conversationItemId}/reject?${workspaceQuery}`,
          {
            method: "POST",
            body: JSON.stringify({ actorUserId: "op_maya", reason }),
          },
        );
      }, "Draft rejected and moved to manual review.");
    },
    [runTask, workspaceQuery],
  );

  const classifyAndDraft = useCallback(async () => {
    await runTask(async () => {
      await readApi<{ conversationItemId: string; status: string }>(
        `/api/approval/items/${pendingItemId}/classify-draft?${workspaceQuery}`,
        { method: "POST" },
      );
    }, `Classification and draft generated for ${pendingItemId}.`);
  }, [pendingItemId, runTask, workspaceQuery]);

  const saveBrandVoice = useCallback(async () => {
    if (!brandVoice) {
      return;
    }

    await runTask(async () => {
      await readApi<BrandVoiceSettings>(`/api/approval/settings/brand-voice?${workspaceQuery}`, {
        method: "PATCH",
        body: JSON.stringify({
          tone: brandVoice.tone,
          styleGuidance: brandVoice.styleGuidance,
          mustInclude: brandVoice.mustInclude,
          doNotSay: brandVoice.doNotSay,
          emojiPolicy: brandVoice.emojiPolicy,
          maxCharacters: brandVoice.maxCharacters,
          signature: brandVoice.signature,
        }),
      });
    }, "Brand voice saved.");
  }, [brandVoice, runTask, workspaceQuery]);

  const saveTemplate = useCallback(async () => {
    await runTask(async () => {
      const created = await readApi<ReplyTemplate>(`/api/approval/templates?${workspaceQuery}`, {
        method: "POST",
        body: JSON.stringify({
          intentLabel: newTemplateIntent,
          name: newTemplateName,
          body: newTemplateBody,
          active: true,
        }),
      });

      if (!created.id) {
        throw new Error("Template creation did not return an id.");
      }

      setNewTemplateName("");
      setNewTemplateBody("");
    }, "Template saved.");
  }, [newTemplateBody, newTemplateIntent, newTemplateName, runTask, workspaceQuery]);

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: 24,
        display: "grid",
        gap: 16,
        background: "#F1F5F9",
      }}
    >
      <header>
        <h1 style={{ margin: 0, color: "#0F172A" }}>Approval Workspace</h1>
        <p style={{ marginTop: 6, color: "#475569" }}>
          Review AI drafts, edit before send, and audit every operator decision.
        </p>
      </header>

      {notice ? <p style={{ margin: 0, color: "#0B6B34" }}>{notice}</p> : null}
      {error ? <p style={{ margin: 0, color: "#B91C1C" }}>{error}</p> : null}

      <section
        style={{
          border: "1px solid #CBD5E1",
          borderRadius: 10,
          background: "#FFFFFF",
          padding: 14,
          display: "grid",
          gap: 8,
        }}
      >
        <strong>Generate classification + draft</strong>
        <p style={{ margin: 0, color: "#64748B", fontSize: 13 }}>
          Use sample IDs `ia_1001` or `ia_1002` to push new items into approval flow.
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            value={pendingItemId}
            onChange={(event) => setPendingItemId(event.target.value)}
            style={{
              border: "1px solid #CBD5E1",
              borderRadius: 8,
              padding: "8px 10px",
              minWidth: 180,
            }}
          />
          <button
            type="button"
            disabled={busy || !pendingItemId.trim()}
            onClick={() => void classifyAndDraft()}
            style={{
              border: "none",
              borderRadius: 8,
              background: "#1D4ED8",
              color: "#FFFFFF",
              padding: "8px 12px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Classify + Draft
          </button>
        </div>
      </section>

      <section
        style={{
          display: "grid",
          gap: 12,
          gridTemplateColumns: "minmax(280px, 1fr) minmax(360px, 1.4fr)",
          alignItems: "start",
        }}
      >
        <div
          style={{
            border: "1px solid #CBD5E1",
            borderRadius: 10,
            background: "#FFFFFF",
            padding: 14,
          }}
        >
          {loading ? (
            <p style={{ margin: 0, color: "#64748B" }}>Loading approval queue...</p>
          ) : (
            <ApprovalQueue
              items={queueItems}
              selectedConversationItemId={selectedConversationItemId}
              onSelectConversationItem={setSelectedConversationItemId}
            />
          )}
        </div>

        <div
          style={{
            border: "1px solid #CBD5E1",
            borderRadius: 10,
            background: "#FFFFFF",
            padding: 14,
          }}
        >
          <ApprovalComposer
            item={selectedItem}
            isBusy={busy}
            onApprove={onApprove}
            onEditAndSend={onEditAndSend}
            onReject={onReject}
          />
        </div>
      </section>

      <section
        style={{
          border: "1px solid #CBD5E1",
          borderRadius: 10,
          background: "#FFFFFF",
          padding: 14,
          display: "grid",
          gap: 12,
        }}
      >
        <h2 style={{ margin: 0, color: "#0F172A" }}>Brand Voice Settings</h2>

        {brandVoice ? (
          <>
            <label style={{ display: "grid", gap: 4 }}>
              <span style={{ color: "#475569", fontSize: 12 }}>Tone</span>
              <input
                value={brandVoice.tone}
                onChange={(event) =>
                  setBrandVoice((current) =>
                    current
                      ? {
                          ...current,
                          tone: event.target.value,
                        }
                      : current,
                  )
                }
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              />
            </label>

            <label style={{ display: "grid", gap: 4 }}>
              <span style={{ color: "#475569", fontSize: 12 }}>Style guidance</span>
              <textarea
                value={brandVoice.styleGuidance}
                onChange={(event) =>
                  setBrandVoice((current) =>
                    current
                      ? {
                          ...current,
                          styleGuidance: event.target.value,
                        }
                      : current,
                  )
                }
                rows={3}
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              />
            </label>

            <button
              type="button"
              disabled={busy}
              onClick={() => void saveBrandVoice()}
              style={{
                width: "fit-content",
                border: "none",
                borderRadius: 8,
                background: "#0F766E",
                color: "#FFFFFF",
                padding: "8px 12px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Save Brand Voice
            </button>
          </>
        ) : null}
      </section>

      <section
        style={{
          border: "1px solid #CBD5E1",
          borderRadius: 10,
          background: "#FFFFFF",
          padding: 14,
          display: "grid",
          gap: 12,
        }}
      >
        <h2 style={{ margin: 0, color: "#0F172A" }}>Reply Templates</h2>
        <ul style={{ margin: 0, paddingLeft: 18, color: "#334155" }}>
          {templates.map((template) => (
            <li key={template.id}>
              <strong>{template.name}</strong> ({template.intentLabel})
            </li>
          ))}
        </ul>

        <div style={{ display: "grid", gap: 8 }}>
          <label style={{ display: "grid", gap: 4 }}>
            <span style={{ color: "#475569", fontSize: 12 }}>Intent</span>
            <select
              value={newTemplateIntent}
              onChange={(event) => setNewTemplateIntent(event.target.value as IntentLabel)}
              style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
            >
              <option value="price_inquiry">price_inquiry</option>
              <option value="booking_inquiry">booking_inquiry</option>
              <option value="product_detail_inquiry">product_detail_inquiry</option>
              <option value="uncertain">uncertain</option>
            </select>
          </label>

          <label style={{ display: "grid", gap: 4 }}>
            <span style={{ color: "#475569", fontSize: 12 }}>Template name</span>
            <input
              value={newTemplateName}
              onChange={(event) => setNewTemplateName(event.target.value)}
              style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
            />
          </label>

          <label style={{ display: "grid", gap: 4 }}>
            <span style={{ color: "#475569", fontSize: 12 }}>Template body</span>
            <textarea
              value={newTemplateBody}
              onChange={(event) => setNewTemplateBody(event.target.value)}
              rows={3}
              style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
            />
          </label>

          <button
            type="button"
            disabled={busy || !newTemplateName.trim() || !newTemplateBody.trim()}
            onClick={() => void saveTemplate()}
            style={{
              width: "fit-content",
              border: "none",
              borderRadius: 8,
              background: "#4338CA",
              color: "#FFFFFF",
              padding: "8px 12px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Add Template
          </button>
        </div>
      </section>
    </main>
  );
}
