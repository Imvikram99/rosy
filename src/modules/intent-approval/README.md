# Intent Detection, Drafting, and Approval Module (Thread 3)

This module implements the Thread 3 scope as a boundary-safe package that depends on repository interfaces rather than Meta or HubSpot internals.

## Included

- deterministic intent classification with confidence scoring
- keyword dictionaries for price, booking, details, and spam
- LLM fallback classification for uncertain cases
- brand voice + reply template aware draft generation
- approval queue services
- approve / edit-and-send / reject actions
- API handler layer for approval endpoints
- approval queue UI components
- brand voice + template settings services and APIs
- approval workspace page (`/approval`)
- fixture-backed tests for core exit criteria

## File Map

- `domain/types.ts`: Thread 3 domain types
- `domain/repositories.ts`: required repository and gateway interfaces
- `intent/*`: deterministic classifier + fallback orchestration
- `draft/*`: prompt construction + draft generation
- `approval/approval-service.ts`: queue actions and audit-safe send path
- `api/approval-api.ts`: framework-agnostic API handlers
- `ui/*`: approval queue and draft editor UI
- `settings/*`: brand voice + template settings services
- `runtime.ts`: fixture-backed module wiring for local MVP flow
- `testing/in-memory-repositories.ts`: in-memory fixtures for thread-parallel development
- `__tests__/*`: intent and approval flow tests

## Safety Defaults

- deterministic rules run first
- fallback LLM runs only when deterministic confidence is low or uncertain
- uncertain, spam, low intent, and low-confidence items are forced to human approval
- every draft and final send action writes audit events
- edit-and-send is supported as first-class action

## Integration Notes

- expected shared contracts:
  - `ConversationItemRepository`
  - `IntentClassificationRepository`
  - `DraftReplyRepository`
  - `AuditEventRepository`
- queue API should expose `awaiting_approval` conversation items with their latest classification and pending draft
- wiring to real Next.js route files can adapt `createIntentApprovalApiHandlers`
- included Next.js routes:
  - `GET /api/approval/queue`
  - `POST /api/approval/items/:id/classify-draft`
  - `POST /api/approval/items/:id/approve`
  - `POST /api/approval/items/:id/edit-and-send`
  - `POST /api/approval/items/:id/reject`
  - `GET|PATCH /api/approval/settings/brand-voice`
  - `GET|POST /api/approval/templates`
