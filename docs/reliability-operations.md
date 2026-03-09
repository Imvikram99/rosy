# Reliability And Observability Operations

This document describes operational endpoints and recovery tooling added for Thread 5.

## Health endpoint

- `GET /api/health`
- Returns:
  - overall health (`ok`, `degraded`, `down`)
  - database check status
  - Redis check status
  - queue depth snapshot across workflow queues

`503` is returned when critical checks are down.

## Failure dashboard endpoint

- `GET /api/admin/reliability/failures`
- Query params:
  - `workspaceId` (optional)
  - `limit` (optional, default `50`, max `200`)
- Returns:
  - count of failed conversations
  - dead-letter workflow run count
  - retrying workflow run count
  - failed workflow run count
  - latest failed conversation items with workflow metadata

## Replay endpoint

- `POST /api/admin/reliability/replay`
- Body:
  - `workspaceId` (optional)
  - `conversationItemIds` (optional array)
  - `limit` (optional)
  - `dryRun` (optional boolean)
  - `actorId` (optional)
- Behavior:
  - creates a new queued `WorkflowRun` for each selected failed conversation item
  - enqueues a `workflow_retry` job
  - records `workflow_replay_enqueued` audit events

## CLI tooling

- Dashboard snapshot:
  - `npm run reliability:dashboard -- --workspace-id ws_demo_001 --limit 20`
- Replay failed workflows:
  - `npm run reliability:replay -- --workspace-id ws_demo_001 --limit 10`
- Dry-run replay planning:
  - `npm run reliability:replay -- --workspace-id ws_demo_001 --dry-run`

## Correlation IDs

- Request handlers now emit `x-request-id` and `x-correlation-id` headers.
- Structured logs include request/job/workflow context.
- HubSpot client forwards `X-Request-ID` and `X-Correlation-ID` headers.
- Audit events inherit request/correlation IDs from the observability context.
