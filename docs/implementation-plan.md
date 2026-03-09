# Implementation Plan: Instagram Social Revenue Ops MVP

## Document Purpose

This document turns the MVP PRD and tech spec into an execution plan for the first working release.

It is optimized for a small team building the first production workflow:

Instagram comment or DM -> intent detection -> reply or DM handoff -> qualification -> HubSpot lead sync -> attribution.

The plan assumes a narrow MVP, fast iteration, and strong emphasis on reliability and trust.

## Planning Assumptions

- MVP scope stays Instagram-only
- HubSpot is the only CRM integration
- the team builds a modular monolith
- design partners are onboarded during development, not after it
- reliability and auditability are product features, not hardening work deferred to the end

## Team Assumptions

Recommended minimum team shape:

- 1 product-minded full-stack engineer
- 1 backend/platform-leaning engineer
- 1 founder handling product, discovery, onboarding, and design partner feedback

If only one engineer is available:

- keep the same phase order
- reduce polish and admin flexibility
- do not expand the MVP scope

## Success Definition

The implementation is successful when a design partner can:

- connect Instagram and HubSpot
- enable the default workflow
- receive supported Instagram interactions in the inbox
- review or approve replies
- sync qualified leads to HubSpot
- inspect a clean attribution trail

And when the internal team can:

- detect failures quickly
- retry failed jobs safely
- explain every workflow step through audit logs and timeline views

## Workstreams

The build should run across these parallel workstreams:

- product and design partner feedback
- app foundation and auth
- Meta integration and webhook ingestion
- inbox and workflow state
- intent detection and AI drafting
- approval and operator actions
- HubSpot sync and attribution
- observability and reliability
- QA and release readiness

## Sequence Principles

- finish the event pipeline before polishing AI
- finish auditability before broad automation
- finish one repeatable workflow before general configuration
- ship internal operator visibility before trying to hide complexity

## Delivery Phases

## Phase 0: Setup And Validation

Target duration:

- 3 to 5 days

Goals:

- lock MVP scope
- prepare the repository and infrastructure baseline
- validate external integration prerequisites

Tasks:

- initialize app repository structure
- set coding standards, environment conventions, and deployment baseline
- set up local Postgres and Redis
- create dev, staging, and secret-management approach
- confirm Meta app setup path and required review scope
- confirm HubSpot app setup and required scopes
- define first design partner profile and outreach list

Deliverables:

- running app shell
- database and queue services available locally
- integration prerequisites documented
- issue tracker seeded with phase tasks

Exit criteria:

- team can run the app locally
- schema migration flow exists
- Meta and HubSpot app setup requirements are understood well enough to proceed

## Phase 1: Foundation

Target duration:

- 1 week

Goals:

- establish the system of record
- ship the minimum app structure
- support workspace and integration connection records

Tasks:

- implement base app shell and authenticated area
- create core database schema
- add users, workspaces, workspace membership, and integration connection tables
- add encrypted secret storage for provider tokens
- set up background job processing with Redis-backed queues
- set up structured logging and request correlation
- build audit event helpers

Deliverables:

- app skeleton with auth
- initial migrations
- queue worker running
- base audit logging in place

Exit criteria:

- engineers can create a workspace and persist integration records
- jobs can be enqueued and processed locally
- logs contain correlation identifiers and workspace context

## Phase 2: Meta Webhook Ingestion

Target duration:

- 1 week

Goals:

- ingest supported Instagram webhook events safely and asynchronously
- create normalized inbound records without duplicates

Tasks:

- implement Meta webhook verification endpoint
- implement webhook event receive endpoint
- persist raw webhook payloads
- compute deterministic dedupe keys
- normalize supported inbound events into `inbound_events`
- create `conversation_items` from supported events
- add dead-letter handling for malformed or unsupported payloads
- expose minimal internal admin visibility for received events

Deliverables:

- working webhook ingress pipeline
- normalized inbound event records
- idempotent duplicate handling

Exit criteria:

- duplicate webhook deliveries do not create duplicate conversation items
- malformed payloads fail visibly
- inbound event volume and failure counts are observable

## Phase 3: Inbox And Workflow State

Target duration:

- 1 week

Goals:

- give operators a usable inbox for supported Instagram interactions
- establish workflow state transitions before automation logic deepens

Tasks:

- build inbox list view
- build conversation item detail view
- show source metadata, content snapshot, intent placeholder, and workflow state
- implement status model for `new`, `classified`, `awaiting_approval`, `manual_review`, `crm_synced`, `failed`, and `closed`
- support assignment and manual takeover actions
- display timeline and audit events in the item detail view

Deliverables:

- usable operator inbox
- item detail screen
- visible workflow status and audit trail

Exit criteria:

- operators can inspect an inbound event without raw database access
- state transitions are persisted and visible in the UI
- failed items can be identified from the inbox

## Phase 4: Intent Detection

Target duration:

- 4 to 6 days

Goals:

- identify the top lead-worthy interactions reliably enough for early use

Tasks:

- implement deterministic keyword and rules-based intent detection
- define initial intent labels
- add confidence scoring
- route uncertain cases to approval or manual review
- store label explanations or rule hits for auditability
- add inbox filtering by intent and confidence

Deliverables:

- working intent classifier
- high-intent filtering in inbox
- explanation metadata on classified items

Exit criteria:

- obvious price, booking, and detail inquiries are classified correctly in test fixtures
- low-confidence items are not auto-advanced blindly
- operators can filter the inbox to high-intent work only

## Phase 5: Reply Drafting And Approval

Target duration:

- 1 week

Goals:

- support safe reply drafting with human review
- establish the trust model before pushing automation further

Tasks:

- implement brand voice settings
- add reply template support
- integrate LLM draft generation for supported cases
- store prompt version, generated draft, and final sent reply
- build approval queue
- add approve, edit-and-send, reject, and manual takeover actions
- record approval actions in the audit log

Deliverables:

- approval queue in UI
- editable AI draft replies
- audit trail for suggested and final responses

Exit criteria:

- every AI draft can be edited before send
- approval actions are persisted and visible
- risky or uncertain items require human review by default

## Phase 6: Send Actions And Workflow Completion

Target duration:

- 4 to 6 days

Goals:

- complete the operator workflow from approved item to outbound action

Tasks:

- implement send job handler for supported Instagram reply or DM actions
- add local idempotency protection for outbound sends
- update workflow state after successful send
- surface provider errors and retry behavior
- ensure failed sends route to visible failed state

Deliverables:

- end-to-end send path for approved replies
- reliable status updates after send attempts

Exit criteria:

- approved items can be sent successfully through the supported flow
- repeated worker retries do not create duplicate sends
- send failures are visible and recoverable

## Phase 7: HubSpot Sync And Attribution

Target duration:

- 1 week

Goals:

- prove the revenue story by syncing qualified conversations into HubSpot and preserving traceability

Tasks:

- implement HubSpot OAuth flow
- add contact resolution logic
- create or update contacts in HubSpot
- create notes or activity records for source traceability
- persist CRM object IDs locally
- create attribution records
- build attribution view in UI

Deliverables:

- working HubSpot integration
- contact sync path
- attribution timeline linking Instagram to HubSpot

Exit criteria:

- a qualified conversation can create or update a HubSpot contact
- source interaction is traceable from the app to the CRM record
- sync failures are observable and retryable

## Phase 8: Reliability Hardening

Target duration:

- 1 week

Goals:

- raise confidence that the workflow is safe for live design partner use

Tasks:

- add queue retry policies and dead-letter queues
- add connection health checks
- add alerting for job failures and sync failures
- improve token expiry and reconnection handling
- add rate-limit handling for external APIs
- add internal admin views or scripts for replaying failed jobs
- tighten audit timelines and failure explanations

Deliverables:

- alerting baseline
- dead-letter handling
- operator-visible failure states with recovery path

Exit criteria:

- the team can detect and recover common failure modes
- no critical path failure depends on reading raw logs only
- integration health degradation is visible before customers report it

## Phase 9: Design Partner Rollout

Target duration:

- 1 to 2 weeks

Goals:

- validate the product with real users and real inbound traffic
- refine onboarding into something repeatable

Tasks:

- onboard 2 to 5 design partners
- connect one Instagram account and one HubSpot instance per partner
- turn on the default workflow
- monitor usage daily
- run weekly feedback sessions
- fix activation blockers and reliability issues first
- document repeated onboarding steps and pain points

Deliverables:

- live design partner usage
- onboarding checklist
- prioritized bug and UX backlog from real use

Exit criteria:

- at least one partner completes the full workflow successfully
- at least one partner sees lead capture or attribution value
- onboarding is understandable enough to repeat without founder improvisation every time

## Milestone Schedule

Suggested sequence:

1. Week 1: Phase 0 and Phase 1
2. Week 2: Phase 2
3. Week 3: Phase 3
4. Week 4: Phase 4 and start Phase 5
5. Week 5: finish Phase 5 and Phase 6
6. Week 6: Phase 7
7. Week 7: Phase 8
8. Weeks 8-9: Phase 9

This timeline is realistic only if:

- the team stays Instagram-only
- design requests do not expand scope
- reliability work is not deferred

## Critical Path

These items are on the critical path:

- Meta app and webhook readiness
- workspace and integration schema
- webhook ingestion and normalization
- inbox and workflow state
- approval flow
- outbound send handling
- HubSpot sync
- attribution view

If any of these slip, the MVP outcome slips.

## Dependency Order

Recommended dependency chain:

1. schema and queue foundation
2. Meta webhook ingestion
3. inbox and workflow state
4. intent detection
5. draft generation and approval
6. outbound send path
7. HubSpot sync
8. attribution view
9. hardening and rollout

Do not start with:

- advanced analytics
- multi-channel abstractions
- rich permissions systems
- autonomous AI behavior

## Testing Plan By Phase

### Phase 1-2

- migration tests
- queue worker smoke tests
- webhook verification tests
- duplicate delivery tests

### Phase 3-5

- state transition tests
- intent classifier tests
- UI tests for inbox and approval queue
- audit event creation tests

### Phase 6-7

- outbound send idempotency tests
- HubSpot sync tests
- contact resolution tests
- attribution record tests

### Phase 8-9

- failure injection tests
- expired token scenarios
- retry and dead-letter tests
- end-to-end design partner workflow tests

## Operational Checklist

Before design partner rollout:

- staging environment is live
- logs and metrics are accessible
- secret rotation and token encryption are in place
- support process exists for failed workflow recovery
- known unsupported account states are handled explicitly in the UI

## Product Feedback Loop

The founder should run a weekly review covering:

- activation blockers
- workflow reliability issues
- AI draft quality issues
- HubSpot sync issues
- time to first value
- whether customers understand the attribution story
- whether onboarding steps can be templated further

## Weekly Metrics To Review

- number of connected Instagram accounts
- number of ingested supported events
- workflow completion rate
- approval rate
- edit rate on AI drafts
- send success rate
- HubSpot sync success rate
- time from connection to first workflow live
- time from first live workflow to first qualified lead
- number of leads with traceable attribution

## Change Control Rules

To protect the MVP, do not add new scope during implementation unless it directly improves:

- workflow reliability
- onboarding speed
- attribution credibility
- design partner activation

Feature requests that should default to later:

- Facebook support
- YouTube support
- advanced reporting
- complex workflow branching
- additional CRMs
- broad publishing features

## Design Partner Operating Model

For each design partner:

- start with one Instagram account
- enable one default workflow template
- assign one clear owner on their side
- review results weekly
- track one concrete business outcome such as captured leads or qualified conversations

## Exit Criteria For MVP Completion

The MVP is ready for broader rollout only when:

- supported Instagram events are ingested reliably
- the default workflow works end-to-end
- replies and DMs are visible, auditable, and recoverable
- qualified leads sync to HubSpot with traceability
- operators trust the workflow enough to stop shadow-processing everything manually
- onboarding does not require custom engineering for the standard flow

## Immediate Next Tasks

The first execution sprint should start with:

- repository and environment bootstrap
- initial schema and migrations
- queue worker setup
- Meta webhook endpoint scaffolding
- raw event persistence
- workspace and integration connection models

## Final Recommendation

Build this MVP like an operations product, not a demo.

That means:

- shipping visibility before sophistication
- shipping reliability before expansion
- shipping one trusted workflow before a platform

If the first Instagram-to-HubSpot workflow is trusted, the company has earned the right to expand. If it is not trusted, broader scope will only compound failure.
