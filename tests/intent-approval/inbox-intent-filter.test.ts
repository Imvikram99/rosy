import assert from "node:assert/strict";
import test from "node:test";

import { InMemoryWorkflowItemRepository } from "../../src/inbox/inMemoryRepository";
import { WorkflowItemService } from "../../src/inbox/service";

const workspaceId = "ws_demo";

test("inbox supports filtering by intent label and confidence", async () => {
  const workflowItemService = new WorkflowItemService(new InMemoryWorkflowItemRepository());

  const highIntentPrice = await workflowItemService.listItems(workspaceId, {
    intentLabel: "price_inquiry",
    minConfidence: 0.9,
  });

  assert.equal(highIntentPrice.length, 1);
  assert.equal(highIntentPrice[0].id, "ci_1001");

  const highIntentBooking = await workflowItemService.listItems(workspaceId, {
    intentLabel: "booking_inquiry",
    minConfidence: 0.8,
  });

  assert.equal(highIntentBooking.length, 1);
  assert.equal(highIntentBooking[0].id, "ci_1005");
});
