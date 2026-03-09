# Parallel Thread Plan: Multi-Codex Execution For MVP

## Purpose

This document explains how to split implementation across multiple Codex threads without creating merge chaos.

Important constraint:

You can run multiple Codex threads in parallel from your side, but this single session cannot directly spawn or manage independent Codex agents. The right way to use multiple threads is:

- give each thread a narrow ownership boundary
- avoid overlapping file ownership
- define interface contracts early
- merge in a strict order

## Core Rule

Do not split work by vague "features."

Split work by:

- layer ownership
- file ownership
- dependency order

If two threads both edit the same core files at the same time, parallelism becomes expensive instead of useful.

## Recommended Thread Count

For this MVP, use 4 to 5 active Codex threads at most.

More than that is usually counterproductive because:

- the codebase is still early
- core interfaces are not yet stable
- too many branches will collide on schema and shared models

## Recommended Parallelization Model

Use one lead thread plus 3 or 4 feature threads.

### Lead Thread

Owns:

- repo bootstrap
- package setup
- shared config
- database schema
- core types
- queue setup
- coding conventions

This thread should land first because every other thread depends on it.

### Feature Threads

After the foundation lands, split by vertical ownership:

- Meta integration and webhook ingestion
- inbox and workflow state UI
- intent detection plus reply drafting plus approval flow
- HubSpot sync plus attribution
- observability and reliability hardening

## Merge Order

Recommended merge order:

1. foundation
2. Meta ingestion
3. inbox and workflow state
4. intent plus approval
5. HubSpot sync and attribution
6. observability and hardening

Do not merge in arbitrary order.

## Thread Assignments

## Thread 0: Foundation

Branch name:

`codex/foundation`

Scope:

- app bootstrap
- TypeScript and linting setup
- env handling
- database and migration setup
- Redis and queue setup
- base auth shell
- workspace and user models
- integration connection models
- audit event helper utilities
- shared type definitions

Files this thread should own:

- root app config
- package manifests
- database schema and migrations
- queue bootstrap files
- shared types
- foundational library modules

Files this thread should avoid editing later:

- Meta-specific logic
- HubSpot-specific logic
- feature UI beyond shell pages

Exit criteria:

- app runs locally
- database migrations work
- queue worker boots
- workspace and integration records can be created

Suggested prompt:

Build the foundation for the Instagram Social Revenue Ops MVP described in [implementation-plan.md](/Users/apple/Documents/vikram_workspace/mylanggraph/rosy/docs/implementation-plan.md), [mvp-prd.md](/Users/apple/Documents/vikram_workspace/mylanggraph/rosy/docs/mvp-prd.md), and [tech-spec.md](/Users/apple/Documents/vikram_workspace/mylanggraph/rosy/docs/tech-spec.md). Own only repo bootstrap, shared config, schema, migrations, queue setup, workspace models, integration connection models, and audit helpers. Do not implement Meta, HubSpot, inbox features, or AI flows. Keep the result mergeable for downstream threads.

## Thread 1: Meta Integration And Webhook Ingestion

Branch name:

`codex/meta-ingestion`

Depends on:

- Thread 0 merged first

Scope:

- Meta webhook verification endpoint
- webhook receive endpoint
- raw payload persistence
- event normalization
- dedupe logic
- inbound event creation
- conversation item creation from supported events
- capability flag hydration if feasible

Files this thread should own:

- Meta integration modules
- webhook routes
- normalization jobs
- inbound event services

Files this thread should avoid editing:

- broad UI files except minimal internal visibility if needed
- HubSpot sync logic
- AI drafting logic

Exit criteria:

- duplicate webhook deliveries do not duplicate conversation items
- inbound event pipeline is asynchronous
- malformed payloads fail visibly

Suggested prompt:

Implement the Meta ingestion layer for the MVP using the contracts from the current schema and tech spec. Focus only on Instagram webhook verification, event ingestion, normalization, deduplication, and creation of inbound events and conversation items. Do not build HubSpot, AI, or broad UI features. Prioritize idempotency and auditability.

## Thread 2: Inbox And Workflow State

Branch name:

`codex/inbox-workflow`

Depends on:

- Thread 0 merged first
- Thread 1 can be in progress, but this thread should work against mocked or fixture-backed inbound events until real ingestion lands

Scope:

- inbox list UI
- conversation detail UI
- workflow state model wiring
- assignment
- manual takeover
- timeline and audit event display
- filters by status and priority

Files this thread should own:

- inbox pages and components
- workflow item APIs
- state transition handlers for operator actions

Files this thread should avoid editing:

- webhook endpoints
- LLM integration
- HubSpot sync modules

Exit criteria:

- operator can inspect conversation items
- workflow states are visible and editable where appropriate
- failed items are visible

Suggested prompt:

Build the operator inbox and workflow state UI for the MVP. Use the PRD and tech spec as the source of truth. Assume normalized inbound events and conversation items exist or will exist shortly. If needed, stub fixture data behind repository interfaces rather than changing Meta ingestion code. Focus on inbox usability, state visibility, assignment, manual takeover, and audit timeline views.

## Thread 3: Intent Detection, Drafting, And Approval

Branch name:

`codex/intent-approval`

Depends on:

- Thread 0 merged first
- can proceed in parallel with Thread 2 using repository interfaces and test fixtures

Scope:

- deterministic intent classification
- confidence scoring
- initial keyword dictionaries
- LLM fallback for uncertain cases
- brand voice settings
- reply template support
- draft generation
- approval queue
- approve, edit-and-send, reject actions

Files this thread should own:

- intent classification services
- AI prompt and draft services
- approval APIs
- approval UI

Files this thread should avoid editing:

- Meta webhook code
- HubSpot sync modules
- core schema without coordination

Exit criteria:

- obvious high-intent items classify correctly
- low-confidence items route to approval
- every draft is editable and auditable

Suggested prompt:

Implement the intent detection, draft generation, and approval flow for the MVP. Start with deterministic rules, add LLM fallback only where needed, and default to safe human approval for uncertain or risky cases. Use repository boundaries rather than reaching into Meta or HubSpot code. Auditability is required for every suggested and final response.

## Thread 4: HubSpot Sync And Attribution

Branch name:

`codex/hubspot-attribution`

Depends on:

- Thread 0 merged first
- can proceed before Thread 1 finishes if it works from conversation-item fixtures and stable domain interfaces

Scope:

- HubSpot OAuth flow
- contact resolution
- contact create or update
- notes or activity writes for traceability
- CRM sync records
- attribution records
- attribution view UI

Files this thread should own:

- HubSpot integration modules
- CRM sync services
- attribution APIs and UI

Files this thread should avoid editing:

- Meta ingestion modules
- approval and draft internals
- shared schema without coordination

Exit criteria:

- qualified items can sync to HubSpot
- sync attempts are idempotent enough for retries
- attribution trail is visible in the app

Suggested prompt:

Implement the HubSpot integration and attribution path for the MVP. Focus on OAuth, contact create or update, note or activity traceability, crm_sync_records, attribution_records, and the basic attribution UI. Keep contact resolution deterministic. Do not expand into deal automation or additional CRMs.

## Thread 5: Reliability And Observability

Branch name:

`codex/reliability`

Depends on:

- best started after Thread 0
- integrates continuously with Threads 1 through 4

Scope:

- queue retry policies
- dead-letter handling
- structured logs
- request and job correlation IDs
- health checks
- failure dashboards or admin views
- recovery tooling for failed workflows

Files this thread should own:

- observability utilities
- logging middleware
- queue wrappers
- health endpoints
- failure replay tools

Files this thread should avoid editing:

- product UI except reliability-specific admin or operator status surfaces
- business logic outside of instrumentation hooks

Exit criteria:

- failures are detectable without raw database inspection
- retries and dead-letter handling work
- supportable recovery path exists for failed workflows

Suggested prompt:

Implement reliability and observability for the MVP. Focus on structured logging, queue retries, dead-letter handling, correlation IDs, health checks, and recovery tooling. Do not change product scope. The goal is to make the Instagram-to-HubSpot workflow diagnosable and recoverable in production.

## Shared Contracts To Freeze Early

Before parallel work begins, freeze these contracts in the foundation branch:

- database table names
- core status enums
- TypeScript domain types
- repository interface shapes
- queue names
- environment variable names

If these move midstream, all threads will conflict.

## Recommended Shared Interfaces

Create shared interfaces for:

- `InboundEventRepository`
- `ConversationItemRepository`
- `WorkflowRunRepository`
- `DraftReplyRepository`
- `CrmSyncRepository`
- `AttributionRepository`
- `AuditEventRepository`

And for service boundaries:

- `IntentClassifier`
- `DraftGenerator`
- `MetaEventNormalizer`
- `HubSpotSyncService`

This lets feature threads code against contracts instead of each other.

## File Ownership Rules

To reduce conflicts:

- only Thread 0 edits foundational config and migration history freely
- if another thread needs schema changes, it should add a new migration instead of rewriting prior migrations
- shared types should be extended carefully and announced before merge
- UI threads should avoid editing integration modules
- integration threads should avoid editing broad UI components

## How To Work In Parallel

Practical sequence:

1. Run Thread 0 first and merge it.
2. Freeze the initial contracts.
3. Start Threads 1, 2, 3, and 4 in parallel.
4. Start Thread 5 once the queue and logging surfaces exist.
5. Merge one branch at a time, rebasing the others after each merge.

## When Not To Parallelize

Do not parallelize:

- the first schema design before contracts are frozen
- broad refactors
- auth rewrites
- major changes to domain models

These are high-conflict areas.

## Merge Checklist For Each Thread

Before merging any thread:

- rebase on latest main
- run relevant tests
- verify no ownership boundary was violated
- verify auditability was preserved
- verify no unsupported platform behavior was introduced

## Recommended Human Workflow

For each Codex thread:

- give it one branch
- give it one doc set: PRD, tech spec, implementation plan
- give it one ownership boundary
- tell it explicitly what not to touch
- merge only after review

## Best Practical Setup

If you want maximum speed with minimum chaos, use:

- 1 thread for foundation
- 1 thread for Meta ingestion
- 1 thread for inbox and approval UI
- 1 thread for HubSpot and attribution
- 1 thread for reliability

That is the best balance for this MVP.

## Final Recommendation

Yes, multiple Codex threads can help here, but only after the foundation branch lands.

Parallelism will help most on:

- Meta ingestion
- inbox UI
- approval workflow
- HubSpot sync
- observability

Parallelism will hurt on:

- schema design
- shared domain models
- uncontrolled refactors

The correct approach is not "one thread per phase."

It is:

One foundation thread first, then multiple threads by ownership boundary.
