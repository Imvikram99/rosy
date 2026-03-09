"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ApprovalQueueItem } from "../domain/types";

interface ApprovalComposerProps {
  item: ApprovalQueueItem | null;
  isBusy?: boolean;
  onApprove: (conversationItemId: string) => Promise<void>;
  onEditAndSend: (conversationItemId: string, editedText: string) => Promise<void>;
  onReject: (conversationItemId: string, reason: string) => Promise<void>;
}

export function ApprovalComposer({
  item,
  isBusy,
  onApprove,
  onEditAndSend,
  onReject,
}: ApprovalComposerProps) {
  const [editorText, setEditorText] = useState("");
  const [rejectReason, setRejectReason] = useState("Not aligned to brand voice");

  useEffect(() => {
    setEditorText(item?.draftReply.suggestedText ?? "");
  }, [item?.draftReply.id, item?.draftReply.suggestedText]);

  const characterCount = useMemo(() => editorText.length, [editorText]);

  if (!item) {
    return (
      <section aria-label="Approval Composer">
        <h2 style={{ marginTop: 0 }}>Draft Review</h2>
        <p style={{ color: "#475569" }}>Select an item from the queue to review.</p>
      </section>
    );
  }

  return (
    <section aria-label="Approval Composer" style={{ display: "grid", gap: 10 }}>
      <header>
        <h2 style={{ margin: 0 }}>Draft Review</h2>
        <p style={{ marginTop: 4, color: "#475569" }}>
          Suggested response is always editable before send.
        </p>
      </header>

      <div style={{ fontSize: 13, color: "#334155" }}>
        <strong>Original message:</strong> {item.conversationItem.contentSnapshot}
      </div>

      <textarea
        value={editorText}
        onChange={(event) => setEditorText(event.target.value)}
        rows={8}
        style={{
          width: "100%",
          border: "1px solid #cbd5e1",
          borderRadius: 10,
          padding: 10,
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 14,
        }}
      />

      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
        <span style={{ color: "#334155" }}>
          Intent: {item.classification.label.replaceAll("_", " ")}
        </span>
        <span style={{ color: "#475569" }}>{characterCount} chars</span>
      </div>

      <div style={{ display: "grid", gap: 8 }}>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onApprove(item.conversationItem.id)}
          style={{
            borderRadius: 10,
            padding: "10px 14px",
            border: "none",
            background: "#0b6b34",
            color: "white",
            cursor: "pointer",
          }}
        >
          Approve and Send Draft
        </button>

        <button
          type="button"
          disabled={isBusy || !editorText.trim()}
          onClick={() => onEditAndSend(item.conversationItem.id, editorText)}
          style={{
            borderRadius: 10,
            padding: "10px 14px",
            border: "1px solid #0f172a",
            background: "white",
            color: "#0f172a",
            cursor: "pointer",
          }}
        >
          Edit and Send
        </button>

        <label style={{ display: "grid", gap: 6 }}>
          <span style={{ fontSize: 12, color: "#475569" }}>Reject reason</span>
          <input
            value={rejectReason}
            onChange={(event) => setRejectReason(event.target.value)}
            style={{
              borderRadius: 10,
              border: "1px solid #cbd5e1",
              padding: "8px 10px",
            }}
          />
        </label>

        <button
          type="button"
          disabled={isBusy || !rejectReason.trim()}
          onClick={() => onReject(item.conversationItem.id, rejectReason)}
          style={{
            borderRadius: 10,
            padding: "10px 14px",
            border: "none",
            background: "#9a3412",
            color: "white",
            cursor: "pointer",
          }}
        >
          Reject Draft
        </button>
      </div>
    </section>
  );
}
