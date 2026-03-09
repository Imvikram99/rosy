# Implementation Plan: Content Studio

## Document Purpose

This document turns the Content Studio PRD, technical spec, and asset schema into an execution plan for the first working release.

It is optimized for building the first reliable production workflow:

Brief -> campaign plan -> generated assets -> approval -> publish or export.

This plan assumes:

- the current Social Revenue Ops platform already exists as the base system
- Content Studio is being added as a major new subsystem
- the first release should be narrow, reliable, and commercially demonstrable

## Planning Assumptions

- V1 stays Instagram-first for direct publishing
- export packaging is acceptable for non-direct channels
- Google is the primary planning and video provider
- ElevenLabs is the primary voice and dubbing provider
- a modular monolith remains the architecture
- asset lineage and approval are non-negotiable from day one
- design partners should use the product while it is still being built

## Team Assumptions

Recommended minimum team shape:

- 1 full-stack/product engineer
- 1 backend/platform engineer
- 1 frontend/product engineer or strong design-minded full-stack engineer
- 1 founder handling customer feedback, prioritization, and design partner onboarding

If only 2 engineers are available:

- keep the same phase order
- reduce UI polish
- defer direct publishing until asset generation and approvals are stable
- do not add more channels or more providers

## Success Definition

The implementation is successful when a design partner can:

- create a workspace brand kit
- submit a campaign brief
- review an AI-generated campaign plan
- generate a package of scripts, captions, short-form video scenes, and voiceovers
- approve an asset version
- publish or export an Instagram-ready asset package
- locate all versions and files in a structured asset library

And when the internal team can:

- recover failed generation jobs
- explain how any asset was created
- inspect provider failures clearly
- trace one publication back to its brief, prompts, versions, and approvals

## Workstreams

The build should run across these workstreams:

- product and design partner feedback
- content data model and storage
- workspace brand kit and briefs
- campaign planning
- provider integrations
- generation orchestration
- asset library and versioning
- approval workflows
- publishing and export
- observability and reliability
- QA and release readiness

## Sequence Principles

- finish data model and storage before building advanced UX
- finish campaign planning before expensive media generation
- finish asset lineage before direct publishing
- finish approvals before scaling automation
- finish one repeatable asset package before broad channel support

## Delivery Phases

## Phase 0: Scope Lock and Provider Validation

Target duration:

- 3 to 5 days

Goals:

- lock the first asset package
- validate provider access and operational constraints
- align on the first design partner use case

Tasks:

- lock V1 scope to:
  - brand kit
  - campaign brief
  - campaign plan
  - script and caption generation
  - Veo video scene generation
  - ElevenLabs voiceover
  - asset library
  - approval
  - Instagram publish or export package
- validate Google Vertex AI access and quotas
- validate ElevenLabs API access and rate limits
- confirm object storage choice and environment setup
- identify first two design partner profiles
- define first demo campaign archetype

Deliverables:

- locked V1 scope
- provider prerequisites documented
- first design partner use cases documented

Exit criteria:

- team knows exactly what content package V1 produces
- provider access is available in dev/staging
- design partner workflow is concrete enough to guide implementation

## Phase 1: Foundation and Schema

Target duration:

- 1 week

Goals:

- establish the core schema and storage contracts
- create the minimal application surfaces for content studio

Tasks:

- add content studio tables from [asset-schema.md](/Users/apple/Documents/vikram_workspace/mylanggraph/rosy/docs/asset-schema.md)
- add object storage integration and signed URL helpers
- add content studio module boundaries in code
- add base API routes for:
  - brand kits
  - campaign briefs
  - campaigns
  - assets
  - asset versions
- add audit helpers for content actions
- add queue names and worker skeletons for content jobs

Deliverables:

- database migrations
- object storage integration
- base CRUD APIs
- worker shell for content jobs

Exit criteria:

- brand kits, briefs, campaigns, and asset shells can be persisted
- files can be uploaded to object storage and referenced safely
- workers can enqueue and process no-op content jobs

## Phase 2: Brand Kit and Brief Intake

Target duration:

- 1 week

Goals:

- let users define generation context
- let users submit reusable content requests

Tasks:

- build brand kit management UI
- build brief creation UI
- support source material upload and attachment metadata
- implement brief validation
- support brief templates
- persist structured brief fields and attachment references
- add brief listing and detail views

Deliverables:

- working brand kit UI
- working brief intake UI
- source upload flow

Exit criteria:

- a user can create a brief with source materials
- a user can reuse a saved brand kit
- a brief can be loaded later without losing structure

## Phase 3: Campaign Planning

Target duration:

- 1 week

Goals:

- generate a usable campaign plan before media generation starts
- reduce wasted provider spend through an early review gate

Tasks:

- implement campaign plan job orchestration
- implement Gemini adapter for planning
- create normalized campaign plan schema and persistence
- build plan review UI
- support approve / reject / regenerate for plans
- store prompts, model metadata, and response summaries

Deliverables:

- campaign plan generation pipeline
- plan review screen
- plan approval action

Exit criteria:

- a brief reliably produces a campaign plan
- users can review plan outputs before generating media
- provider metadata is visible for each plan version

## Phase 4: Copy and Prompt Generation

Target duration:

- 4 to 6 days

Goals:

- generate reusable text assets and generation inputs for media jobs

Tasks:

- generate:
  - hooks
  - scripts
  - captions
  - CTA variants
- persist copy outputs as first-class assets or versions
- generate Veo-ready prompt bundles from approved plans
- support regeneration of text variants
- support version comparison for text outputs

Deliverables:

- text asset generation jobs
- stored copy assets
- prompt bundle generation for downstream media jobs

Exit criteria:

- one approved campaign plan can produce multiple usable text outputs
- text outputs are stored as traceable assets
- variant generation is deterministic enough for operator use

## Phase 5: Video Scene Generation

Target duration:

- 1.5 weeks

Goals:

- generate short-form video scenes reliably enough for demoable client use

Tasks:

- implement Veo adapter
- support text-to-video and image-to-video paths
- store provider request settings and response metadata
- persist generated media files and previews
- create video scene asset versions
- generate thumbnails and previews
- handle provider job polling or async completion flow

Deliverables:

- working video generation pipeline
- object-stored video outputs
- preview and metadata pipeline

Exit criteria:

- a user can generate short Veo clips from an approved plan
- outputs are stored in the asset library with full lineage
- failures are visible and retryable

## Phase 6: Voiceover, Dubbing, and Transcript Layer

Target duration:

- 1 week

Goals:

- add audio as a first-class part of the content package

Tasks:

- implement ElevenLabs TTS integration
- implement transcript generation flow
- implement subtitle artifact generation
- support dubbed variants as sibling or derivative asset versions
- support audio preview and playback in asset detail views

Deliverables:

- voiceover generation
- transcript artifacts
- subtitle artifacts
- dubbed variant flow

Exit criteria:

- a user can create a voiceover for a generated script
- transcripts and subtitle files are stored and discoverable
- dubbed variants are versioned cleanly

## Phase 7: Asset Library and Versioning UX

Target duration:

- 1 week

Goals:

- make the generated system usable day to day
- give users a durable library instead of a queue dump

Tasks:

- build campaign detail view
- build asset library views by campaign and by workspace
- build asset version detail view
- show file previews, metadata, prompts, and lineage
- support filters by:
  - asset type
  - status
  - channel
  - language
- support manual imports and manual version creation where needed

Deliverables:

- usable asset library
- asset version detail page
- lineage visibility

Exit criteria:

- a user can find and inspect assets without database access
- a user can distinguish logical assets from specific versions
- a user can understand where an asset came from

## Phase 8: Approval Workflow

Target duration:

- 4 to 6 days

Goals:

- establish safe review and signoff before publish

Tasks:

- implement approval request state machine
- add internal approval queue
- add approval actions:
  - approve
  - reject
  - needs revision
- add comments and decision history
- record approval audit events
- gate publish actions behind approval checks

Deliverables:

- approval queue
- decision logging
- publish gating

Exit criteria:

- only approved versions can be published
- approval actions are visible and auditable
- revisions create new versions instead of mutating old ones

## Phase 9: Publishing and Export Packaging

Target duration:

- 1 week

Goals:

- let users convert approved assets into usable channel outputs

Tasks:

- implement Instagram-first publication model
- support export bundle generation for non-direct channels
- add publication records and status tracking
- create publish queue and retry logic
- package captions, subtitles, thumbnails, and media files for export
- build publish/export history UI

Deliverables:

- publication model
- export bundle generation
- publish or export actions in UI

Exit criteria:

- an approved asset version can be published or exported cleanly
- publication status is visible
- duplicate publish attempts are idempotent

## Phase 10: Performance Linkage and Downstream Connection

Target duration:

- 1 week

Goals:

- connect the content layer to the existing revenue ops platform

Tasks:

- add publication performance snapshot jobs
- link publication records to channel identifiers
- define the first bridge from publication -> engagement -> attribution
- surface campaign-level content performance summary
- expose content source context to downstream engagement workflows

Deliverables:

- performance snapshot ingestion
- campaign performance summary
- linkage hooks into downstream systems

Exit criteria:

- the team can trace a published asset back to its campaign and forward into engagement context
- performance metrics can be viewed by publication and campaign

## Phase 11: Hardening and Design Partner Rollout

Target duration:

- 1 week

Goals:

- make the first release stable enough for live design partner use

Tasks:

- run end-to-end smoke flows
- add provider failure dashboards
- add queue failure alerts
- add storage integrity checks
- run UX cleanup on asset library and approval flow
- document support and operational playbooks
- onboard first design partners

Deliverables:

- staging-ready build
- operational dashboards
- rollout checklist

Exit criteria:

- end-to-end content workflow works in staging
- provider failures are visible
- first design partner can run the workflow with support

## Critical Path

The critical path is:

1. schema and object storage
2. brief intake
3. campaign planning
4. copy and prompt generation
5. video generation
6. asset library
7. approval
8. publish/export

If the team falls behind, cut in this order:

- direct publishing before export packaging
- dubbing before voiceover
- advanced filters before core asset library
- client-facing review links before internal approval

Do not cut:

- asset versioning
- object storage
- approval state
- provider metadata
- auditability

## First Three Sprints

## Sprint 1

Goals:

- schema
- object storage
- brand kit
- brief intake

Tasks:

- migrations for core content tables
- storage upload flow
- basic brand kit CRUD
- brief CRUD with attachments
- queue skeleton and worker bootstrapping

## Sprint 2

Goals:

- campaign planning
- text assets

Tasks:

- Gemini planning adapter
- campaign plan persistence
- review UI
- copy asset generation
- prompt bundle generation

## Sprint 3

Goals:

- video generation
- asset library baseline

Tasks:

- Veo adapter
- video job orchestration
- media file persistence
- asset listing and asset version detail

## Testing Strategy by Phase

## Unit Tests

Focus on:

- provider request builders
- prompt generation
- versioning rules
- approval state machine
- publish idempotency

## Integration Tests

Focus on:

- brief -> plan
- plan -> text assets
- text -> video generation request pipeline
- storage persistence and metadata integrity
- approval to publish gating

## End-to-End Tests

Focus on:

- create brief
- approve plan
- generate assets
- approve version
- publish or export
- inspect resulting asset and publication history

## Scope Protection Rules

Do not add in V1:

- Facebook direct publishing
- YouTube direct publishing
- TikTok direct publishing
- long-form video editing
- collaborative canvases
- advanced design tooling
- open-ended autonomous content calendars

If the team wants to add something new, it must answer:

1. Does it strengthen the first content package?
2. Does it improve reliability or usability of the existing flow?
3. Can it be added without weakening asset lineage or approval safety?

If not, defer it.

## Release Gates

The product is not ready for live design partner use until:

- asset versions are immutable
- provider/model metadata is stored on all generated outputs
- failed jobs are visible and retryable
- every published asset references one exact approved version
- object storage uploads are verified
- the asset library can explain where outputs came from

## Top Risks During Implementation

### Risk 1: Provider Work Finishes Before Product Workflow

Mitigation:

- build around asset storage, approvals, and library first

### Risk 2: Too Much Time Goes Into Media Polish

Mitigation:

- optimize for structured workflow and usable outputs, not cinematic perfection

### Risk 3: Asset Schema Drifts Mid-Build

Mitigation:

- freeze the core asset/version/publication model early

### Risk 4: Direct Publishing Slows Everything Down

Mitigation:

- allow export bundles as fallback

### Risk 5: Approvals Become a Bottleneck

Mitigation:

- use campaign plan approval to reduce wasted media generation
- add reusable prompt and campaign templates

## MVP Exit Criteria

The first meaningful Content Studio release is complete when:

- a user can create a structured brief
- a user can generate a campaign plan
- a user can generate at least one repeatable asset package:
  - script
  - caption
  - short Veo clip
  - voiceover
- generated outputs are stored in the asset library
- versions are visible and immutable
- an approved version can be published or exported
- the team can trace any output back to its source brief and provider settings

## Recommended Next Artifact

After this plan, the next most useful implementation artifact is:

- `content-studio-schema.sql` if you want to start the database work
- or `content-studio-issues.md` if you want the plan broken into sprint-ready tasks
