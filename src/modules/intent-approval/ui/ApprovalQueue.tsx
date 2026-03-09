"use client";

import React from "react";
import { ApprovalQueueItem } from "../domain/types";

interface ApprovalQueueProps {
  items: ApprovalQueueItem[];
  selectedConversationItemId?: string;
  onSelectConversationItem: (conversationItemId: string) => void;
}

function intentBadgeColor(label: ApprovalQueueItem["classification"]["label"]): string {
  if (label === "price_inquiry" || label === "booking_inquiry") {
    return "#0b6b34";
  }
  if (label === "product_detail_inquiry") {
    return "#1e40af";
  }
  if (label === "spam_low_quality") {
    return "#9a3412";
  }
  return "#475569";
}

export function ApprovalQueue({
  items,
  selectedConversationItemId,
  onSelectConversationItem,
}: ApprovalQueueProps) {
  return (
    <section aria-label="Approval Queue" style={{ display: "grid", gap: 10 }}>
      <header>
        <h2 style={{ margin: 0, fontSize: 20 }}>Approval Queue</h2>
        <p style={{ marginTop: 4, color: "#475569" }}>
          Drafts requiring human review before send.
        </p>
      </header>

      <ul style={{ display: "grid", gap: 10, listStyle: "none", margin: 0, padding: 0 }}>
        {items.map((item) => {
          const isSelected = selectedConversationItemId === item.conversationItem.id;

          return (
            <li key={item.conversationItem.id}>
              <button
                type="button"
                onClick={() => onSelectConversationItem(item.conversationItem.id)}
                style={{
                  width: "100%",
                  textAlign: "left",
                  borderRadius: 10,
                  border: isSelected ? "2px solid #0f172a" : "1px solid #cbd5e1",
                  background: isSelected ? "#f8fafc" : "#ffffff",
                  padding: 12,
                  cursor: "pointer",
                }}
              >
                <div
                  style={{
                    display: "inline-block",
                    marginBottom: 6,
                    padding: "2px 8px",
                    borderRadius: 999,
                    background: intentBadgeColor(item.classification.label),
                    color: "white",
                    fontSize: 12,
                  }}
                >
                  {item.classification.label.replaceAll("_", " ")}
                </div>

                <p style={{ margin: 0, fontWeight: 600, color: "#0f172a" }}>
                  {item.conversationItem.contentSnapshot}
                </p>

                <p style={{ margin: "8px 0 0", color: "#475569", fontSize: 13 }}>
                  Confidence: {(item.classification.confidence * 100).toFixed(0)}%
                </p>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
