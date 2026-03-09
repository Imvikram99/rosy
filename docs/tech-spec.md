# Technical Specification: Instagram Social Revenue Ops MVP

## Document Status

Draft

## Purpose

This document specifies the recommended technical architecture for the MVP defined in [mvp-prd.md](/Users/apple/Documents/vikram_workspace/mylanggraph/rosy/docs/mvp-prd.md).

The technical goal is to ship one reliable workflow:

Instagram comment or DM -> intent detection -> reply or DM handoff -> qualification -> HubSpot lead sync -> attribution.

This spec optimizes for:

- reliability over breadth
- auditability over cleverness
- fast iteration without brittle architecture
- official API compliance

## Scope

This spec covers:

- system architecture
- service boundaries
- data model
- webhook ingestion
- workflow orchestration
- HubSpot synchronization
- observability
- security and operational requirements

This spec does not cover:

- long-term multi-channel architecture in full detail
- enterprise SSO and advanced compliance controls
- non-Instagram integrations beyond HubSpot

## Design Principles

- Do not silently drop lead-worthy events.
- Use official APIs only.
- Prefer one durable workflow over many partial workflows.
- Make every important action traceable.
- Keep AI behind explicit product controls.
- Default to human approval when confidence is low or public risk is high.

## Assumptions

### Product Assumptions

- The MVP serves agencies and high-inbound businesses.
- The first supported channel is Instagram only.
- HubSpot is the only CRM integration in the MVP.
- The default deployment is multi-tenant SaaS.

### Platform Assumptions

- Instagram usage will rely on official Meta business-facing APIs and required app review.
- The user must connect a supported business/professional Instagram account.
- Messaging and automation behavior is constrained by Meta policy and permission scope.
- The system must be designed so workflows degrade safely if some Instagram capabilities are unavailable or approval-limited.

### CRM Assumptions

- HubSpot integration uses OAuth 2.0 for installable app auth.
- Contact creation and updates use HubSpot CRM object APIs.
- Social source traceability can be stored through contact properties, notes, associations, or a combination of these.

## Recommended Stack

This is the recommended implementation stack for MVP speed and operational simplicity.

### Application Layer

- `Next.js` for the web application and authenticated app UI
- `TypeScript` across frontend and backend application logic
- `Node.js` runtime for API and workers

### Backend Services

- `PostgreSQL` as the primary system of record
- `Redis` for queues, retries, short-lived locks, and cache
- `BullMQ` or equivalent Redis-backed job queue for asynchronous workflows

### Infrastructure

- containerized deployment
- managed Postgres
- managed Redis
- object storage for optional raw payload archives
- structured logs and metrics via a hosted observability stack

### AI Layer

- one LLM provider for draft generation and fallback classification support
- deterministic rules ahead of LLM use for obvious keyword-driven cases

### Why This Stack

- one language across app and workers reduces coordination cost
- PostgreSQL is sufficient for the first system of record
- Redis-backed jobs are adequate for webhook and sync orchestration at MVP scale
- Next.js keeps the operator UI and backend surface close together

## High-Level Architecture

```mermaid
flowchart LR
    A["Instagram / Meta Webhooks"] --> B["Webhook Ingress"]
    B --> C["Raw Event Store"]
    B --> D["Normalize Event Job"]
    D --> E["Inbound Events Table"]
    E --> F["Workflow Engine"]
    F --> G["Intent Detection"]
    G --> H["Draft Generation"]
    H --> I["Approval Queue"]
    I --> J["Send Reply / DM Job"]
    J --> K["HubSpot Sync Job"]
    K --> L["Attribution Records"]
    E --> M["Workflow Inbox UI"]
    I --> M
    L --> N["Attribution View UI"]
    O["Operator UI"] --> M
    O --> N
    P["HubSpot API"] --> K
```

## System Components

### 1. Web App

Responsibilities:

- workspace onboarding
- Instagram and HubSpot connection setup
- workflow settings
- inbox and approval UI
- attribution UI

### 2. Public API Layer

Responsibilities:

- authenticated app APIs for UI actions
- public webhook endpoints for Meta
- OAuth callback handlers
- internal command endpoints for approval and workflow actions

### 3. Event Ingestion Layer

Responsibilities:

- verify incoming webhook authenticity
- persist raw payloads
- normalize supported Instagram events
- enforce idempotency

### 4. Workflow Engine

Responsibilities:

- evaluate intent and routing rules
- create workflow runs
- decide whether an item is auto-processable or requires approval
- advance workflow state across retries and failures

### 5. AI Services

Responsibilities:

- classify uncertain inbound content
- generate reply drafts in configured brand voice
- optionally summarize long DM threads for operators

### 6. Approval And Action Layer

Responsibilities:

- present drafts to operators
- record approve, edit, reject, and manual takeover actions
- dispatch send jobs when approved

### 7. CRM Sync Layer

Responsibilities:

- create or update HubSpot contacts
- write attribution notes or metadata
- store sync results and mapping identifiers

### 8. Observability Layer

Responsibilities:

- structured logging
- queue metrics
- failure alerting
- workflow timelines

## Service Boundary Recommendation

For MVP, use a modular monolith rather than microservices.

Recommended logical modules:

- `auth`
- `workspaces`
- `integrations.meta`
- `integrations.hubspot`
- `inbox`
- `workflow-engine`
- `ai`
- `crm-sync`
- `audit`
- `observability`

Why:

- the product is still learning-heavy
- workflow boundaries are still changing
- a modular monolith is easier to ship, test, and refactor in the first 6 to 12 months

## External Integrations

## Instagram / Meta Integration

### Integration Responsibilities

- account connection
- supported webhook subscription
- supported message or comment send actions
- account metadata sync

### Technical Requirements

- verify webhook signatures
- store subscription or account identifiers per workspace
- maintain token refresh or reauthorization handling as required by Meta
- capture enough source metadata to reconstruct conversation context

### Design Constraint

The system must not assume every desirable Instagram interaction is available under the same permission model. The implementation should gate capabilities behind per-account capability flags.

Examples of capability flags:

- `can_receive_dm_events`
- `can_receive_comment_events`
- `can_send_dm_replies`
- `can_post_comment_replies`

This keeps the product resilient if Meta approvals or account eligibility vary.

## HubSpot Integration

### Integration Responsibilities

- OAuth install flow
- contact create or update
- activity or note creation for conversation traceability
- optional associations to deals or other CRM objects in later phases

### Current Official API Surface Used

Based on current HubSpot docs:

- OAuth 2.0 installation flow for public apps
- CRM contacts create/update endpoints
- CRM objects APIs for notes or activity records
- CRM associations APIs where needed

Implementation note:

- use contacts as the primary object in MVP
- use notes or activity objects to preserve event-level social traceability
- avoid custom object complexity unless a clear reporting need emerges

## LLM Integration

### Use Cases

- fallback intent classification for ambiguous content
- reply drafting
- thread summarization for operators

### Guardrails

- rules-first routing for obvious terms like price or booking
- no direct send from open-ended generation by default
- draft generation must include prompt versioning and output audit storage

## Domain Model

The MVP should use these primary domain entities.

### Workspace

Represents a customer or agency-client workspace.

Key fields:

- `id`
- `name`
- `owner_user_id`
- `settings_json`
- `created_at`

### User

Represents an authenticated operator or admin.

Key fields:

- `id`
- `email`
- `name`
- `role`
- `workspace_id`

### IntegrationConnection

Represents an external OAuth or token-backed connection.

Key fields:

- `id`
- `workspace_id`
- `provider` (`meta`, `hubspot`)
- `external_account_id`
- `status`
- `access_token_encrypted`
- `refresh_token_encrypted`
- `expires_at`
- `capabilities_json`

### InboundEvent

Represents the raw normalized Instagram event.

Key fields:

- `id`
- `workspace_id`
- `provider_event_id`
- `event_type`
- `external_account_id`
- `external_thread_id`
- `external_message_id`
- `external_user_id`
- `payload_json`
- `occurred_at`
- `ingested_at`
- `dedupe_key`

### ConversationItem

Represents an operator-facing workflow item.

Key fields:

- `id`
- `workspace_id`
- `inbound_event_id`
- `status`
- `priority`
- `assigned_user_id`
- `intent_label`
- `intent_confidence`
- `requires_approval`
- `last_action_at`

### WorkflowRun

Represents one execution of the default workflow on a conversation item.

Key fields:

- `id`
- `conversation_item_id`
- `workflow_template_key`
- `state`
- `attempt_count`
- `started_at`
- `completed_at`
- `failed_at`

### DraftReply

Represents a suggested or edited reply.

Key fields:

- `id`
- `conversation_item_id`
- `source` (`template`, `llm`, `manual`)
- `draft_text`
- `final_text`
- `approval_status`
- `generated_at`
- `approved_by`
- `sent_at`

### QualificationRecord

Represents extracted or captured lead context.

Key fields:

- `id`
- `conversation_item_id`
- `contact_name`
- `email`
- `phone`
- `qualification_json`

### CrmSyncRecord

Represents the result of a HubSpot sync attempt.

Key fields:

- `id`
- `workspace_id`
- `conversation_item_id`
- `provider` (`hubspot`)
- `target_object_type`
- `target_object_id`
- `operation` (`create`, `update`, `note_create`, `associate`)
- `status`
- `request_fingerprint`
- `error_code`
- `error_message`
- `attempted_at`

### AttributionRecord

Represents the minimal audit trail from social interaction to CRM object.

Key fields:

- `id`
- `workspace_id`
- `conversation_item_id`
- `source_platform`
- `source_account_id`
- `source_event_type`
- `crm_contact_id`
- `attribution_status`
- `created_at`

### AuditEvent

Represents a timeline event.

Key fields:

- `id`
- `workspace_id`
- `conversation_item_id`
- `event_name`
- `actor_type`
- `actor_id`
- `metadata_json`
- `created_at`

## Data Storage Design

### PostgreSQL

Use PostgreSQL for:

- tenant and user records
- connections and capability flags
- normalized inbound events
- conversation items
- workflow state
- approvals
- CRM mapping
- attribution and audit trails

### Redis

Use Redis for:

- background job queues
- retry scheduling
- short-lived dedupe or distributed locks
- ephemeral rate-limit counters

### Object Storage

Optional but recommended for:

- raw webhook payload archives
- debug snapshots for failed workflows

## Core Workflows

## Workflow 1: Webhook Ingestion

```mermaid
sequenceDiagram
    participant Meta as Meta Webhooks
    participant API as Webhook API
    participant DB as Postgres
    participant Q as Queue
    Meta->>API: POST webhook payload
    API->>API: Verify signature
    API->>DB: Store raw event + dedupe key
    API->>Q: Enqueue normalization job
    API-->>Meta: 200 OK quickly
```

Implementation rules:

- return success quickly after verification and persistence
- do not perform LLM or CRM work inline on the webhook request
- all downstream processing must be async

## Workflow 2: Event Normalization

Steps:

1. Load raw payload.
2. Determine supported event type.
3. Compute idempotent dedupe key.
4. Upsert `InboundEvent`.
5. Create or update `ConversationItem`.
6. Enqueue intent detection job.

Failure handling:

- malformed payloads go to dead-letter state with audit event
- unsupported payloads are stored but not promoted to operator inbox

## Workflow 3: Intent Detection

Execution order:

1. deterministic rules
2. keyword dictionaries
3. LLM fallback for uncertain cases

Output:

- intent label
- confidence score
- spam or low-quality flag
- explanation metadata for audit

Rules:

- high-confidence deterministic labels can skip LLM classification
- low-confidence outputs must set `requires_approval = true`

## Workflow 4: Draft Generation

Triggered when:

- the item is lead-worthy
- the workflow template permits a draft

Inputs:

- normalized event content
- recent conversation context
- workspace brand voice config
- selected workflow template

Outputs:

- draft text
- draft source metadata
- prompt version identifier

Rules:

- do not auto-send open-ended LLM output by default
- generate a draft even when human approval is required

## Workflow 5: Approval And Send

Operator actions:

- approve
- edit and send
- reject
- mark manual takeover

System actions:

- enqueue send job
- record audit event
- transition conversation status

Rules:

- any public-facing risky action should default to approval
- failed sends must push the item into a visible failed state

## Workflow 6: Qualification And HubSpot Sync

Steps:

1. Determine if the conversation meets qualification threshold.
2. Resolve whether to create or update an existing contact.
3. Write core contact fields.
4. Write source metadata.
5. Create a note or activity record with conversation traceability.
6. Store CRM object IDs locally.
7. Create attribution record.

HubSpot strategy:

- start with contact-centric sync
- attach a note for the source conversation trail
- keep deal creation out of MVP unless explicitly required by a design partner

## State Machines

### ConversationItem Status

Allowed values:

- `new`
- `classified`
- `awaiting_approval`
- `manual_review`
- `ready_to_send`
- `sent`
- `qualified`
- `crm_synced`
- `failed`
- `closed`

### WorkflowRun State

Allowed values:

- `queued`
- `running`
- `waiting_for_approval`
- `retrying`
- `completed`
- `failed`
- `dead_letter`

## Internal API Surface

These are recommended internal endpoints for the web app and operators.

### Auth And Setup

- `POST /api/workspaces`
- `POST /api/integrations/meta/connect`
- `GET /api/integrations/meta/callback`
- `POST /api/integrations/hubspot/connect`
- `GET /api/integrations/hubspot/callback`

### Webhooks

- `GET /api/webhooks/meta` for verification challenge
- `POST /api/webhooks/meta` for event delivery

### Inbox

- `GET /api/inbox/items`
- `GET /api/inbox/items/:id`
- `POST /api/inbox/items/:id/assign`
- `POST /api/inbox/items/:id/manual-takeover`

### Approval

- `POST /api/inbox/items/:id/approve`
- `POST /api/inbox/items/:id/reject`
- `POST /api/inbox/items/:id/edit-and-send`

### Workflow Settings

- `GET /api/workflows/default`
- `PATCH /api/workflows/default`
- `PATCH /api/workspaces/:id/brand-voice`

### Attribution

- `GET /api/attribution/items`
- `GET /api/attribution/items/:id`

## Queue And Job Design

Recommended queues:

- `meta_webhook_normalize`
- `intent_classify`
- `draft_generate`
- `send_message`
- `hubspot_sync`
- `workflow_retry`
- `dead_letter_reprocess`

Job requirements:

- idempotent handlers
- exponential backoff on transient failures
- bounded retries
- dead-letter routing for repeated failures

## Idempotency Strategy

Idempotency is critical for webhook and CRM flows.

### Inbound Event Idempotency

Use a dedupe key built from the external provider event identity plus event type and account context.

Rules:

- duplicate webhook deliveries must not create duplicate conversation items
- normalization jobs must be safe to replay

### Outbound Send Idempotency

Store send-attempt records before dispatch where possible.

Rules:

- repeated worker retries must not send duplicate public replies if the upstream provider accepted a prior send
- if provider-side idempotency is weak, local send locks and status checks are required

### HubSpot Sync Idempotency

Rules:

- use deterministic match logic for contact resolution
- store request fingerprints
- avoid repeated note creation on retried jobs unless needed

## Contact Resolution Strategy

Recommended MVP order:

1. Existing local CRM mapping by external user ID if already known
2. Exact email match when available
3. Exact phone match when available
4. Create new contact if no deterministic match exists

Do not use fuzzy matching in MVP.

Reason:

- fuzzy matching creates trust and attribution errors
- deterministic matching is easier to explain and support

## Attribution Strategy

MVP attribution should be conservative.

### Attribution Rule

Create an attribution record when:

- a supported Instagram interaction enters the workflow
- a qualified lead is created or updated in HubSpot

### What To Show

- source interaction timestamp
- source interaction text snapshot
- intent label
- approval and send actions
- HubSpot contact ID
- HubSpot note or activity ID if created

### What Not To Claim

- do not claim closed revenue unless the CRM connection and customer workflow make that traceable
- do not imply causal attribution beyond the recorded workflow path

## Capability Flagging

Because platform access can vary, every workspace integration should maintain capability flags.

Capability checks should gate:

- whether DM workflows are enabled
- whether comment reply workflows are enabled
- whether auto-send is permitted
- whether account health is degraded due to auth or permission issues

This prevents the UI from offering workflows the account cannot actually execute.

## Security

### Secrets

- encrypt access and refresh tokens at rest
- keep encryption keys outside the database
- rotate credentials operationally

### Tenant Isolation

- every record must be scoped to a workspace
- enforce workspace scoping at query and application layers

### PII Handling

- treat inbound messages and qualification data as sensitive
- minimize stored payloads where possible
- redact sensitive values from logs

### Webhook Security

- verify signatures on inbound Meta webhooks
- reject payloads that fail verification
- rate limit suspicious traffic

## Reliability Requirements

The MVP should satisfy these technical reliability behaviors:

- webhook acknowledgement must be fast and asynchronous
- downstream failures must be observable
- retries must be automatic for transient errors
- manual fallback must remain possible for failed workflow items
- operator-visible status must be derived from real workflow state, not guessed UI state

## Observability

### Logs

Structured logs should include:

- request id
- workspace id
- connection id
- external account id
- conversation item id
- workflow run id
- job id
- provider status and error codes

### Metrics

Track at minimum:

- webhook receive count
- webhook verification failures
- normalization success rate
- intent classification latency
- draft generation latency
- send success rate
- HubSpot sync success rate
- queue depth by queue
- dead-letter count

### Alerts

Alert on:

- sustained webhook verification failures
- high job failure rate
- dead-letter spikes
- HubSpot sync failure spikes
- missing event ingestion heartbeat for active accounts

## Admin And Operator UX Constraints

The technical design must support:

- inbox filters by workflow state and intent
- item-level timeline visibility
- explicit failed state with recoverability
- manual takeover without data loss
- quick activation of the default workflow

## Deployment Topology

Recommended MVP deployment:

- one web service for app UI and authenticated APIs
- one worker service for queues and background jobs
- one Postgres instance
- one Redis instance

Optional:

- one scheduler or cron process for token refresh, health scans, and dead-letter reprocessing

This is sufficient for MVP scale and keeps operational burden low.

## Build Plan

### Phase 1: Foundations

- workspace and user model
- Postgres schema
- Redis queue setup
- Meta webhook ingress
- raw event persistence
- audit infrastructure

### Phase 2: Core Workflow

- event normalization
- conversation item creation
- inbox UI
- deterministic intent rules
- approval queue

### Phase 3: AI And CRM

- LLM draft generation
- HubSpot OAuth
- contact sync
- attribution records
- note or activity writing in HubSpot

### Phase 4: Hardening

- retries and dead-letter handling
- capability flags
- metrics and alerts
- onboarding polish
- design partner support tooling

## Testing Strategy

### Unit Tests

Cover:

- intent routing logic
- capability checks
- contact resolution logic
- workflow state transitions
- idempotency helpers

### Integration Tests

Cover:

- Meta webhook verification and normalization
- queue-driven workflow execution
- HubSpot contact create or update flow
- attribution record creation

### End-To-End Tests

Cover:

- connect account
- receive event
- classify intent
- approve draft
- send reply
- sync to HubSpot
- inspect attribution trail

### Failure Tests

Cover:

- duplicate webhook delivery
- provider send failure
- HubSpot timeout or rate-limit
- expired token scenarios
- worker crash and job retry recovery

## Release Gates

Before opening the MVP beyond design partners:

- duplicate webhook deliveries do not duplicate conversation items
- every workflow step is visible in the audit trail
- failure states are recoverable by operators
- HubSpot syncs are traceable and reasonably idempotent
- the default workflow can be enabled without engineering involvement

## Open Technical Questions

- which exact Instagram webhook fields and permissions are approved for the first app review scope
- whether comment-to-DM initiation is uniformly available across all intended account types or feature-gated
- whether HubSpot notes alone are sufficient for attribution traceability or if a custom property set is also needed
- whether the MVP should store full raw message bodies long-term or retain only sanitized snapshots
- what rate limits and retry semantics must be explicitly handled for the chosen Meta and HubSpot endpoints

## Recommended First Database Tables

- `users`
- `workspaces`
- `workspace_members`
- `integration_connections`
- `inbound_events`
- `conversation_items`
- `workflow_runs`
- `draft_replies`
- `qualification_records`
- `crm_sync_records`
- `attribution_records`
- `audit_events`

## Final Technical Recommendation

Build the MVP as a modular monolith with a queue-backed async workflow engine, PostgreSQL as the system of record, Redis for orchestration, and strict auditability around every lead-worthy event.

Do not optimize first for AI sophistication or channel breadth.

Optimize first for this:

An Instagram interaction enters the system, is handled visibly and reliably, and can be traced all the way into HubSpot without ambiguity.
