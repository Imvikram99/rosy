# Technical Specification: Content Studio

## Document Status

Draft

## Purpose

This document specifies the recommended technical architecture for the Content Studio defined in [content-studio-prd.md](/Users/apple/Documents/vikram_workspace/mylanggraph/rosy/docs/content-studio-prd.md).

The technical goal is to ship a reliable content production workflow:

Brief -> campaign plan -> generated assets -> approval -> publish/export -> downstream engagement and attribution.

This spec optimizes for:

- reliable generation workflows over one-off demos
- asset lineage and auditability
- provider abstraction without hiding important provider differences
- reusability across agencies and SMB workspaces
- direct integration with the existing Social Revenue Ops system

## Relationship to Existing Platform

Content Studio is an upstream subsystem of the current Social Revenue Ops platform.

The existing platform handles:

- inbound engagement
- inbox workflows
- qualification
- HubSpot sync
- attribution

Content Studio adds:

- campaign briefing
- brand-aware generation
- asset storage and versioning
- approval
- publishing and export packaging

The combined platform becomes:

Brief -> generate -> approve -> publish -> engage -> qualify -> sync -> attribute.

## Scope

This spec covers:

- system architecture
- service boundaries
- provider integration design
- generation pipeline orchestration
- asset storage and processing
- approval and publishing flow
- observability and security requirements
- data model references

This spec does not cover:

- pixel-perfect UI design
- full long-form video editing
- ad platform buying workflows
- non-core external editing tools

## Design Principles

- Every generated asset must be traceable.
- Generation should be asynchronous and durable.
- Assets must be stored once and referenced many times.
- Provider-specific capabilities must be explicit, not assumed.
- Users should approve high-risk content before publish.
- The asset system must degrade safely when a provider fails.
- The product should optimize for repeatable campaign workflows, not ad hoc prompt experiments.

## Assumptions

### Product Assumptions

- The initial release is agency-first and SMB-friendly.
- Instagram is the first direct publishing target.
- Export packaging is acceptable for channels not yet directly integrated.
- The same workspace model from the core platform is reused.

### Provider Assumptions

- `Gemini` is used for brief understanding, planning, copy generation, and prompt generation.
- `Veo` on Vertex AI is used for short-form video generation.
- `ElevenLabs` is used for voiceover, speech-to-text, and dubbing.
- Provider capabilities differ and must be captured in model/provider metadata per job and per asset version.

### Infrastructure Assumptions

- The platform remains a modular monolith in the first major version.
- PostgreSQL remains the primary system of record.
- Redis-backed queues remain the primary background job system.
- Object storage is required for all generated binary assets.

## Recommended Stack

### Application Layer

- `Next.js`
- `TypeScript`
- `Node.js`

### Data and Storage

- `PostgreSQL` for metadata and workflow state
- `Redis` for queues, retries, locks, and transient orchestration state
- `S3-compatible object storage` for source files, generated media, thumbnails, transcripts, subtitle files, and export bundles

### Queues and Workers

- `BullMQ` or equivalent Redis-backed job system
- dedicated worker processes for:
  - campaign planning
  - image generation
  - video generation
  - voiceover generation
  - dubbing and transcription
  - publishing and packaging
  - performance sync

### AI / Media Providers

- `Google Vertex AI`
  - `Gemini 2.5 Pro`
  - `Gemini 2.5 Flash`
  - `Veo`
- `ElevenLabs`

### Why This Stack

- one application/runtime model reduces coordination overhead
- object storage is the right system of record for media binaries
- PostgreSQL is sufficient for asset metadata, approvals, versions, and publish state
- Redis-backed queues are adequate for multi-step generation orchestration
- provider calls can be wrapped cleanly in adapters without forcing microservices

## High-Level Architecture

```mermaid
flowchart LR
    A["Workspace / Brand Kit"] --> B["Campaign Brief UI"]
    B --> C["Campaign Plan Service"]
    C --> D["Generation Orchestrator"]
    D --> E["Gemini Planning / Copy Jobs"]
    D --> F["Veo Video Jobs"]
    D --> G["ElevenLabs Audio Jobs"]
    E --> H["Asset Version Store"]
    F --> H
    G --> H
    H --> I["Approval Service"]
    I --> J["Publishing / Export Service"]
    J --> K["Instagram / Export Packages"]
    K --> L["Performance Snapshot Jobs"]
    K --> M["Downstream Inbox / Attribution Linkage"]
    N["Object Storage"] --> H
    O["PostgreSQL"] --> C
    O --> H
    O --> I
    O --> J
    P["Redis / Queues"] --> D
```

## Core Components

## 1. Workspace and Brand Layer

Responsibilities:

- workspace configuration
- brand kits
- client-specific rules
- approval policies
- reusable campaign templates

Key outputs:

- generation-ready brand context
- compliance constraints
- channel defaults

## 2. Brief Intake Layer

Responsibilities:

- structured brief collection
- attachment upload
- brief validation
- template-based initialization

Key outputs:

- normalized campaign brief
- source materials linked to storage
- generation request seed

## 3. Campaign Planning Layer

Responsibilities:

- interpret brief using Gemini
- generate angle matrix, hooks, themes, CTA variants, and shot suggestions
- provide an approval gate before expensive media generation

Key outputs:

- campaign plan
- generation bundles
- derived prompts

## 4. Generation Orchestrator

Responsibilities:

- create generation jobs
- dispatch provider-specific work
- handle retries and partial failures
- persist status transitions
- maintain lineage across prompts, source assets, and outputs

Key outputs:

- generation job records
- asset version records
- provider call audit trail

## 5. Provider Adapters

### Gemini Adapter

Responsibilities:

- prompt assembly
- brief-to-plan conversion
- copy generation
- script generation
- prompt rewriting for Veo and image generation

### Veo Adapter

Responsibilities:

- text-to-video scene generation
- image-to-video generation
- first-frame / last-frame guided clip generation
- provider-specific request normalization

### ElevenLabs Adapter

Responsibilities:

- TTS voiceover generation
- transcript generation
- dubbing
- subtitle source creation

Provider adapters should expose a normalized internal interface, but provider-specific capabilities must still be stored in metadata.

## 6. Asset Service

Responsibilities:

- create asset containers
- create immutable asset versions
- attach provider metadata
- attach source relationships
- maintain approval status and publish state
- generate derivatives like thumbnails or subtitle files

The asset service should not directly own generation. It should own the storage contract.

## 7. Approval Service

Responsibilities:

- route assets for review
- capture comments and approval actions
- enforce approval policy by workspace and asset type
- support client-facing review links or internal review flows

## 8. Publishing and Export Service

Responsibilities:

- transform approved assets into channel-ready packages
- schedule direct publishing for supported channels
- generate export bundles for unsupported channels
- persist publication state and identifiers

## 9. Performance and Linkage Service

Responsibilities:

- fetch or receive performance data for published assets
- associate published assets with engagement and inbound workflows
- link content performance to downstream lead and attribution systems

## Module Boundaries

Recommended logical modules:

- `content.brand`
- `content.briefs`
- `content.planning`
- `content.generation`
- `content.assets`
- `content.approvals`
- `content.publishing`
- `content.performance`
- `providers.google`
- `providers.elevenlabs`
- `storage`
- `audit`
- `observability`

## Service Boundary Recommendation

Keep this as a modular monolith initially.

Reasons:

- workflows are tightly coupled
- provider mix will evolve
- schema changes will be frequent early
- asset lineage and approvals are easier to manage in one codebase

Split into separate services only if:

- media processing scale becomes operationally distinct
- provider throughput requires independent autoscaling
- object-storage processing becomes the clear bottleneck

## End-to-End Flow

## Flow 1: Brief to Campaign Plan

1. User submits brief and optional source files.
2. API validates the brief and persists it.
3. Brief ingestion job normalizes attachments and extracts metadata.
4. Planning job calls Gemini.
5. Campaign plan is stored.
6. Plan enters `draft` or `needs_review`.

## Flow 2: Plan to Generated Assets

1. User selects asset package from campaign plan.
2. Orchestrator creates generation jobs.
3. Gemini generates scripts, prompts, and caption sets.
4. Veo generates short video scenes.
5. ElevenLabs generates voiceovers or dubbed tracks where requested.
6. Outputs are uploaded to object storage.
7. Asset and asset version records are created.
8. Derivative jobs may create thumbnails, subtitles, and export files.

## Flow 3: Approval to Publish

1. Selected asset versions are submitted for approval.
2. Approval service assigns reviewers based on workspace policy.
3. Reviewer approves, rejects, or requests revision.
4. Approved assets are either:
   - sent to publish queue for supported channels
   - packaged as exports
5. Publication records are created and tracked.

## Flow 4: Publish to Revenue Linkage

1. Published asset record stores external publication identifiers.
2. Performance sync jobs pull metrics.
3. Published asset is linked to downstream engagement events where possible.
4. Revenue ops layer later ties engagement and CRM outcomes back to the source asset and campaign.

## Queue Design

Recommended queues:

- `content_brief_ingest`
- `content_campaign_plan`
- `content_copy_generate`
- `content_image_generate`
- `content_video_generate`
- `content_audio_generate`
- `content_transcript_generate`
- `content_derivatives_generate`
- `content_approval_notifications`
- `content_publish`
- `content_export_bundle`
- `content_performance_sync`

Queue job payloads should be small and reference IDs, not embed large prompts or files.

## Idempotency Strategy

Use idempotency at three layers:

### Request Layer

- user-triggered generate requests should carry a request fingerprint

### Job Layer

- generation jobs should be uniquely keyed by asset request group and version intent

### Provider Layer

- provider request metadata should include a stable internal request ID where supported

This prevents:

- double charges
- duplicate assets
- duplicate publishing attempts

## Storage Architecture

## Metadata Storage

Store in PostgreSQL:

- briefs
- plans
- asset containers
- asset versions
- generation jobs
- approvals
- publications
- performance snapshots
- audit events

## Binary Storage

Store in object storage:

- source uploads
- generated images
- generated videos
- audio files
- subtitle files
- thumbnails
- export bundles
- provider response artifacts where useful

Storage keys should follow a deterministic structure such as:

`workspace/{workspaceId}/campaign/{campaignId}/asset/{assetId}/version/{versionId}/{fileKind}`

## Asset Processing Rules

- asset containers are mutable records representing the logical asset
- asset versions are immutable snapshots
- every publish action references a specific approved asset version
- user edits should create a new asset version, not overwrite an older one

## Provider Integration Design

## Gemini Integration

Use Gemini for:

- campaign planning
- caption and script generation
- shot list generation
- content rewriting
- metadata extraction from briefs

Operational notes:

- store provider prompt inputs and outputs
- separate high-cost planning jobs from lower-cost variant jobs
- support provider/model configuration per workspace tier

## Veo Integration

Use Veo for:

- short-form scene generation
- image-to-video animation
- guided scene variants

Operational notes:

- treat Veo outputs as clip-level building blocks
- support multiple scene generations per campaign
- preserve provider request settings per version

## ElevenLabs Integration

Use ElevenLabs for:

- voiceover generation
- transcription
- dubbing

Operational notes:

- store transcript and subtitle metadata separately from raw media
- treat dubbed variants as sibling asset versions

## Security Requirements

- object storage access must be private by default
- signed URLs should be short-lived
- provider credentials must be encrypted at rest
- approval and publish actions must require authenticated users
- client-facing review links must be scoped, revocable, and time-limited
- regulated workspaces should support stricter approval gates

## Authorization Model

Suggested roles:

- `workspace_owner`
- `workspace_admin`
- `content_operator`
- `client_reviewer`

Recommended permissions:

- owners/admins manage provider connections and brand kits
- operators create briefs, run generation, and manage assets
- client reviewers approve or reject but do not change workspace settings

## Observability

Track:

- job queue depth
- provider latency
- provider failure rates
- generation success rate by asset type
- asset approval funnel
- publish success rate
- time from brief to approved asset

Structured logs should always include:

- workspace id
- campaign id
- asset id
- asset version id
- generation job id
- provider
- model
- request id
- correlation id

## Failure Modes and Recovery

### Provider Failure

Mitigation:

- retry with capped backoff
- preserve partial outputs
- mark failed jobs visibly

### Object Storage Failure

Mitigation:

- do not finalize asset version until upload completes
- checksum and verify file integrity

### Duplicate Publish

Mitigation:

- idempotency key per publication intent
- unique publish attempt record

### Broken Approval Flow

Mitigation:

- approval state machine with explicit transitions
- immutable audit events for approval actions

## Release Strategy

### Phase 1

- brief intake
- planning
- text assets
- Veo clip generation
- ElevenLabs voiceovers
- asset storage
- approvals

### Phase 2

- Instagram direct publish
- export bundles
- localization and dubbing

### Phase 3

- performance sync
- downstream linkage to revenue ops flows

## Data Model Reference

The detailed content studio data model is defined in [asset-schema.md](/Users/apple/Documents/vikram_workspace/mylanggraph/rosy/docs/asset-schema.md).

This tech spec assumes:

- one logical asset can have many immutable versions
- one campaign can own many assets
- one publish action references one exact asset version
- one generated binary file can have multiple derivative records

## Open Technical Questions

1. Should final scene stitching happen inside the app or via an external processing layer?
2. Should publish packaging be modeled as a derivative asset version or a separate publication artifact?
3. Should campaign plans be versioned independently or treated as mutable drafts until approval?
4. How much provider-specific prompt configuration should be exposed to advanced agency users?
5. Should external review links be first-class now or added after internal approvals stabilize?

## Recommendation

Implement Content Studio as a durable workflow system around generation, not as a raw prompt interface.

The technical moat comes from:

- asset lineage
- workflow orchestration
- approval controls
- publishing linkage
- downstream attribution compatibility

Not from direct model access alone.
