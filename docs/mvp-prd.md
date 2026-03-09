# MVP PRD: Instagram Social Revenue Ops

## Document Status

Draft

## Document Purpose

This PRD defines the first shippable product for the Social Revenue Ops platform.

It translates the product vision into a tightly scoped MVP designed to prove one thing:

Capture more qualified leads from Instagram comments and DMs without adding headcount.

This document is intentionally narrow. It is for the first production release, not the long-term platform.

## Product Summary

The MVP is an Instagram-first workflow product for agencies and high-inbound businesses.

The core workflow is:

Instagram comment or DM -> intent detection -> reply or DM handoff -> qualification -> HubSpot lead sync -> attribution.

The MVP is not a generic scheduler, not a full social inbox across all networks, and not an autonomous AI bot.

## Background

Customers spend money to create social attention, but a portion of purchase intent dies in comments and DMs because:

- inbound signals are buried in noisy conversations
- response times are slow
- operators switch between tools manually
- valuable leads never reach CRM
- teams cannot prove which social conversations influenced revenue

Existing tools cover parts of the problem, but the first release should focus on the revenue workflow, not broad channel coverage.

## Problem Statement

Agencies and high-inbound brands miss revenue because high-intent Instagram comments and DMs are not captured, responded to, qualified, and synced into CRM reliably.

## Target Release Outcome

Within the MVP, a customer should be able to:

1. Connect an Instagram business account.
2. Connect HubSpot.
3. Turn on one default high-intent workflow.
4. Receive Instagram comments and DMs in a unified workflow inbox.
5. Detect intent such as price, booking, link, demo, or details.
6. Reply with either an approved template, an AI draft, or a human response.
7. Move the prospect into DM when appropriate.
8. Create or update a lead in HubSpot with source traceability.
9. See a basic attribution trail from Instagram interaction to CRM object.

## Goals

### Primary Goal

Prove that a reliable Instagram-to-HubSpot workflow can convert inbound social intent into attributable pipeline.

### Secondary Goals

- reduce response time for high-intent Instagram conversations
- reduce manual triage work for agency operators
- establish trust in automation through approval controls and auditability
- create a repeatable onboarding template for agencies

## Non-Goals

The MVP will not:

- support Facebook, YouTube, Reddit, X, or Threads
- include a full publishing or content calendar suite
- include broad social listening across the web
- support multiple CRMs beyond HubSpot
- support fully autonomous open-ended AI replying
- optimize for solo creators or very low-volume users
- include enterprise governance features like SSO or custom SLAs

## Success Criteria

The MVP is successful if it proves these outcomes with early design partners:

- supported Instagram events are ingested reliably enough that customers trust the system
- high-intent conversations are identified and acted on faster than the current manual process
- qualified leads reach HubSpot with source traceability
- agencies can go live with one repeatable workflow without heavy custom engineering
- at least some customers can point to pipeline or clear lead value influenced by the workflow

## Target Users

### Primary ICP

Agencies managing Instagram-heavy client accounts with measurable inbound engagement.

### Secondary ICP

High-inbound DTC brands and high-ticket service businesses with active Instagram comments and DMs.

### User Roles

Agency Admin:

- connects accounts
- configures workflows
- views account-level performance

Account Manager / Operator:

- works the inbox
- reviews AI drafts
- approves or edits responses
- monitors lead routing

Marketing or Revenue Lead:

- reviews attribution and lead impact
- decides whether the workflow is producing business value

## Personas

### Persona 1: Agency Operator

Needs:

- one place to see high-intent inbound activity
- fast handling of repetitive questions
- confidence that leads are not missed

Pain:

- jumping between Instagram and CRM
- manually copying data into HubSpot
- delayed responses and client complaints

### Persona 2: Agency Owner

Needs:

- repeatable workflows across clients
- proof of client ROI
- low-friction onboarding

Pain:

- custom service work disguised as software
- tools that are unreliable or hard to standardize

### Persona 3: Brand Growth Lead

Needs:

- proof that social engagement creates pipeline
- lower response time for buying-intent comments
- safe automation with brand control

Pain:

- social is measured on activity, not revenue
- hot prospects are lost in manual workflows

## Aha Moment

The aha moment occurs when a user can open the attribution view and see that a specific Instagram comment or DM became a HubSpot lead through the system's workflow, with a visible trail of detection, response, qualification, and sync events.

## Core User Journey

### Default Happy Path

1. User connects Instagram and HubSpot.
2. User enables the default high-intent workflow template.
3. A prospect comments on a post or sends a DM with buying-intent language.
4. The system ingests the event and creates an inbox item.
5. The system classifies intent and recommends the next action.
6. If policy and settings allow, the system creates a DM or reply draft.
7. A human approves, edits, or sends manually, depending on workflow settings.
8. The prospect responds and is qualified.
9. The system creates or updates the HubSpot contact and associated activity.
10. The attribution view shows the source interaction and workflow history.

### Failure-Tolerant Path

1. An Instagram event is received.
2. A processing or delivery step fails.
3. The failure is visible in workflow status.
4. The item is retried or routed to manual handling.
5. No lead-worthy conversation is silently dropped.

## Top Use Cases

### Use Case 1: Price Inquiry

Comment or DM includes terms like:

- price
- how much
- cost
- pricing

Desired outcome:

- quick response
- move into DM if appropriate
- capture contact and route to HubSpot

### Use Case 2: Booking Inquiry

Comment or DM includes terms like:

- book
- appointment
- schedule
- demo
- consultation

Desired outcome:

- provide next step
- qualify
- create CRM lead with clear source attribution

### Use Case 3: Product Or Service Detail Inquiry

Comment or DM includes terms like:

- details
- does this work for
- can you explain
- where is the link

Desired outcome:

- respond fast
- move the user into the next conversion step
- avoid losing intent to delay

## Scope

### In Scope For MVP

- Instagram account connection for supported business workflows
- HubSpot integration
- inbox for supported Instagram comments and DMs
- intent detection on inbound comments and DMs
- default workflow templates for top high-intent cases
- AI reply suggestions in brand voice
- human approval queue
- limited rules-based automation on supported flows
- comment-to-DM handoff where supported
- lead creation or update in HubSpot
- audit trail and basic attribution view
- multi-workspace support sufficient for agency use

### Out Of Scope For MVP

- multi-network inbox
- advanced campaign publishing
- social listening beyond connected account interactions
- deep analytics beyond workflow and attribution basics
- advanced team permission matrix
- vertical-specific custom modules
- automated outbound growth workflows
- unsupported platform workarounds or scraping-based features

## Functional Requirements

### FR-1: Workspace And Account Setup

The system must allow a user to:

- create a workspace
- connect an Instagram business account through supported auth flows
- connect a HubSpot account
- assign at least one Instagram account to a workspace

Acceptance criteria:

- a user can complete account connection without engineering intervention
- the system clearly indicates connection status and broken auth states

### FR-2: Instagram Event Ingestion

The system must ingest supported inbound Instagram events relevant to the MVP:

- comments
- comment replies if part of the supported workflow
- DMs where supported

Acceptance criteria:

- each supported event is stored with source metadata
- duplicate events are handled idempotently
- failed event processing is visible and retryable

### FR-3: Unified Workflow Inbox

The system must provide a single workflow inbox for supported Instagram interactions.

Each inbox item should include:

- source account
- event type
- conversation or post context
- detected intent status
- workflow state
- assigned owner if applicable

Acceptance criteria:

- operators can sort or filter by high-intent, awaiting approval, synced, failed, and needs-human states
- an operator can open the full event and workflow timeline from the inbox

### FR-4: Intent Detection

The system must classify supported inbound interactions by likely business intent.

Initial intent labels:

- price inquiry
- booking inquiry
- product or service detail inquiry
- low intent
- spam or low-quality
- uncertain

Acceptance criteria:

- the system records an intent label and confidence score
- uncertain or low-confidence items can be routed to manual review
- intent labels are visible in the inbox and audit trail

### FR-5: Brand Voice And Reply Drafting

The system must support reply generation aligned to customer-configured brand voice.

The MVP should support:

- AI-generated draft replies
- editable response templates
- manual editing before send

Acceptance criteria:

- users can define simple brand voice guidance
- every AI draft can be edited before send
- the system stores what was suggested and what was actually sent

### FR-6: Human Approval And Manual Takeover

The system must support safe human control.

Capabilities:

- approve a draft
- edit a draft
- reject a draft
- mark conversation for manual takeover

Acceptance criteria:

- approval is the default mode for risky or low-confidence cases
- users can see why an item requires approval
- the workflow history records who approved, edited, or sent the response

### FR-7: Workflow Rules

The system must support a minimal rules engine for the default Instagram workflow.

Rules should allow:

- which intent labels trigger suggestions
- which labels require approval
- whether comment-to-DM handoff is attempted
- which interactions are routed directly to manual review

Acceptance criteria:

- a user can activate the default workflow with minimal configuration
- rules changes are reflected in future workflow decisions

### FR-8: Lead Capture And Qualification

The system must support a basic qualification flow before CRM sync where appropriate.

The MVP should support:

- capturing contact details when available
- recording key qualification context
- tagging the lead with source metadata

Acceptance criteria:

- captured lead context is attached to the CRM sync payload
- the system records which workflow produced the lead

### FR-9: HubSpot Sync

The system must create or update HubSpot records for qualified interactions.

The MVP should support:

- creating or updating contacts
- attaching social source metadata
- storing a traceable event history or note for the conversation

Acceptance criteria:

- sync success or failure is visible
- duplicate creation risk is minimized with deterministic matching logic
- the origin Instagram interaction can be traced from the CRM record

### FR-10: Attribution View

The system must provide a basic attribution view for MVP customers.

This should show:

- source Instagram account
- source interaction type
- detected intent
- workflow actions taken
- CRM sync status
- linked CRM object if available

Acceptance criteria:

- a user can trace a lead from Instagram interaction to HubSpot object
- the view favors auditability over fancy dashboarding

### FR-11: Audit Log And Workflow Timeline

The system must maintain an auditable timeline for each lead-worthy conversation.

Timeline events should include:

- event received
- intent classified
- draft created
- draft edited
- response sent
- qualification captured
- CRM sync attempted
- CRM sync succeeded or failed

Acceptance criteria:

- operators can inspect the full timeline from within the product
- silent failures are not acceptable for supported flows

### FR-12: Reliability And Failure Handling

The system must fail safely.

Required behaviors:

- retries for transient failures
- clear failed state for unrecoverable issues
- manual fallback when automation does not complete
- alertable internal events for failed processing and failed syncs

Acceptance criteria:

- workflow state is always visible to internal operators or admins
- failed or incomplete flows can be surfaced without digging through logs

## Non-Functional Requirements

### NFR-1: Official API Compliance

The MVP must rely on officially supported platform and CRM APIs.

### NFR-2: Auditability

Every supported workflow action must be traceable at the event level.

### NFR-3: Safe Failure

The system must not silently drop supported lead-worthy events.

### NFR-4: Trustworthy Defaults

Automation defaults must favor human approval for ambiguous or risky cases.

### NFR-5: Time-To-Value

The default workflow should be activatable quickly by a small team without implementation-heavy setup.

### NFR-6: Reusability

Core event, workflow, and attribution primitives should be designed so new channels can reuse them later.

## UX Requirements

### Required Screens

- workspace onboarding
- Instagram connection status
- HubSpot connection status
- workflow inbox
- item detail with timeline
- approval queue
- workflow settings
- attribution view

### Inbox States

The inbox should support at least these states:

- new
- high intent
- awaiting approval
- manual review
- synced
- failed
- closed

### UX Principles

- operators must understand what happened without reading raw logs
- actions and failures must be explicit
- setup should start from a default workflow template, not a blank page

## Data Model

The MVP should support these core objects:

- workspace
- connected Instagram account
- connected HubSpot account
- inbound event
- conversation item
- intent classification
- workflow rule
- response draft
- approval action
- qualification record
- CRM sync record
- attribution record
- audit event

## Event Model

For each supported lead-worthy interaction, the system should record:

- source platform
- source account
- source post or thread identifier where available
- source user identifier where available and permitted
- event timestamp
- event content snapshot
- intent label
- confidence score
- workflow actions
- response content sent
- CRM record identifiers
- sync timestamps and status

## Default Workflow Template

The MVP should ship with one opinionated default workflow:

1. Detect inbound comment or DM.
2. Classify intent.
3. If low confidence or high risk, send to approval queue.
4. If supported and configured, suggest or initiate DM handoff.
5. Ask a qualifying follow-up or CTA.
6. Create or update HubSpot contact for qualified conversations.
7. Record attribution and full workflow timeline.

This template should be used to accelerate onboarding and prevent configuration sprawl.

## Prioritization

### P0 Requirements

- Instagram connection
- HubSpot connection
- event ingestion
- inbox
- intent detection
- AI draft suggestions
- approval queue
- HubSpot sync
- attribution trail
- audit log
- failure visibility

### P1 Requirements

- configurable workflow thresholds
- basic assignment in inbox
- limited rules tuning
- default templates for top use cases

### P2 Requirements

- more advanced analytics
- richer team permissions
- more workflow branches
- more verticalized templates

## Dependencies

- official Instagram/Meta APIs for supported interactions
- HubSpot APIs
- LLM provider for draft generation and/or classification
- internal queueing, storage, and background processing infrastructure
- observability and alerting stack

## Key Risks For MVP

### Risk 1: Event Reliability

If supported Instagram events are not captured and processed reliably, trust collapses.

Response:

- prioritize ingestion durability and retries over feature breadth

### Risk 2: AI Quality

If drafts are poor, users will treat the product as a manual inbox.

Response:

- start with narrow templates and high-approval defaults

### Risk 3: Slow Onboarding

If the first workflow is difficult to activate, activation and retention will be weak.

Response:

- use one opinionated workflow template and concierge onboarding for early customers

### Risk 4: Weak Attribution

If HubSpot traceability is weak, the product loses its revenue story.

Response:

- build event-level traceability from the first release

## Metrics

### Product Metrics

- time from connection to first workflow live
- supported event ingestion success rate
- workflow completion rate
- CRM sync success rate
- approval rate
- edit rate on AI replies

### Customer Outcome Metrics

- median response time for high-intent interactions
- number of qualified leads captured
- number of leads synced to HubSpot
- number of attributable opportunities or deals created

### Business Metrics

- pilot-to-paid conversion
- design partner retention
- expansion within agency accounts

## Release Readiness Criteria

Before the MVP is considered ready for broader rollout:

- the default workflow works end-to-end for design partners
- failed workflows are visible and recoverable
- HubSpot sync traceability is demonstrable
- onboarding can be completed without custom engineering for the default workflow
- early users trust the system enough to stop running everything manually

## Open Questions

- what exact Instagram interaction types are supported in the first release under official APIs and current app review constraints
- what is the minimum viable qualification payload for HubSpot
- when should a workflow create only a contact vs a contact plus associated note or deal
- what confidence threshold should gate auto-send vs approval
- what is the cleanest attribution model that is conservative but commercially useful

## Post-MVP Expansion Triggers

Only expand scope after the MVP proves:

- reliable Instagram workflow completion
- clear customer trust in the workflow
- repeatable onboarding across multiple customers
- measurable CRM and attribution value

If those conditions are met, the next expansions can include:

- Facebook
- YouTube
- additional CRM integrations
- richer analytics
- more industry-specific templates

## Final Product Statement

The MVP is a reliable, Instagram-first, human-in-the-loop revenue workflow system for agencies and high-inbound businesses.

Its job is simple:

Do not let buying intent die in Instagram comments and DMs.
