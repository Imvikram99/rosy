# Content Studio PRD: AI Asset Generation, Approval, Publishing, and Distribution

## Document Status

Draft

## Document Purpose

This PRD defines the next major product surface after the Instagram Social Revenue Ops MVP:

an AI content studio that helps agencies and small businesses create, store, approve, publish, and operationalize marketing assets for client accounts.

This document is intentionally founder- and product-focused. It defines what the product should do, for whom, where the sharp MVP edge is, and how this content layer should connect to the existing inbox, engagement, CRM sync, and attribution system.

## Relationship to Existing Product

This is not a replacement for [mvp-prd.md](/Users/apple/Documents/vikram_workspace/mylanggraph/rosy/docs/mvp-prd.md).

It is an upstream product layer.

The combined system becomes:

Brief -> generate assets -> approve -> publish -> engage -> capture leads -> sync CRM -> attribute revenue.

The current product proves inbound engagement-to-revenue.

This product expands the platform into content creation and distribution for agencies and small business owners who also need help producing the assets that drive that inbound engagement.

## Product Summary

The content studio is a Google-first, workflow-driven content system for agencies and SMBs.

It should let a user:

1. Define a campaign brief.
2. Generate scripts, hooks, captions, stills, short-form video scenes, voiceovers, and localized variants.
3. Store every asset and prompt in a structured library.
4. Route assets through approval.
5. Publish or export channel-ready variants.
6. Connect asset performance back to engagement and revenue workflows.

This is not a generic design tool, not a pure scheduler, and not a thin wrapper on model APIs.

The product is a content operating system tied to distribution and business outcomes.

## Strategic Positioning

### Category

AI Content Studio + Distribution Engine for agencies and SMBs

### Core Promise

Turn one campaign brief into approved, channel-ready assets and measurable business outcomes.

### Why This Product Exists

Small businesses and agencies do not only struggle to respond to inbound social demand.

They also struggle to produce enough usable content consistently because:

- creative production is expensive
- owners do not know what to post
- raw files and variants are scattered across drives and chats
- approvals are slow and informal
- content tools stop at creation and do not connect to publishing, engagement, or revenue

## Problem Statement

Agencies and SMBs lose growth because they cannot consistently transform ideas, offers, and campaign goals into reusable, approved, multi-channel content assets fast enough.

## Target Release Outcome

In the first meaningful release of Content Studio, a customer should be able to:

1. Create a brand profile for a workspace or client.
2. Submit a campaign brief with objective, offer, audience, and channel targets.
3. Generate:
   - content angles
   - hooks
   - captions
   - still images
   - short-form video clips
   - voiceovers
   - subtitles
4. Store generated assets with versions, prompts, and approval state.
5. Approve or reject assets.
6. Publish to the first supported channel or export channel-ready packages.
7. Reuse existing assets for new variants, reposts, or localization.
8. Connect published assets to downstream engagement and attribution systems.

## Primary Users

### Primary ICP

Agencies managing 10 to 100 social accounts for SMB and mid-market clients.

### Secondary ICP

Small business owners with no in-house creative team and recurring need for:

- reels
- promotional videos
- carousels
- voiceovers
- localized content

### User Roles

Agency Owner / Admin:

- manages clients and workspaces
- controls billing and permissions
- approves final content policy

Account Manager:

- creates briefs
- requests assets
- reviews drafts
- coordinates approvals

Designer / Content Operator:

- edits generated outputs
- assembles final publishable assets
- manages asset library

Client Approver / Business Owner:

- reviews and approves content
- requests changes
- signs off on final assets

## Jobs To Be Done

### Functional Job

Help me turn a business goal or offer into channel-ready content without hiring a full creative team.

### Emotional Job

Reduce the stress and chaos of “what do we post this week?” and “where is the latest version?”

### Business Job

Increase content output and consistency without losing brand control or creating operational mess.

## Aha Moment

The aha moment occurs when a user enters a brief like:

“Promote our new diabetes coaching offer for busy professionals”

and within minutes sees:

- a campaign angle set
- 5 reels scripts
- 3 short Veo scene drafts
- matching captions
- voiceover options
- approved assets stored in one place
- a publish-ready package tied back to the client workspace

That is the moment the user realizes this is not just a generator. It is a content production system.

## Design Principles

- One brief should create many usable outputs.
- Every asset should be traceable to a brief, prompt, model, and version.
- Human approval should exist wherever brand or legal risk matters.
- Publishing should be an outcome of the workflow, not a separate tool handoff.
- The product should optimize for repeatability, not one-off creative experiments.
- The asset library should become a reusable system of record, not a dump of files.

## Product Principles

- Sell outcomes, not models.
- Keep the UX simple enough for SMB owners.
- Keep the workflow structured enough for agencies.
- Treat AI generation as a subsystem, not the product moat.
- Use content outputs to feed the downstream revenue engine.

## Scope

### In Scope

- brief intake
- brand kit and client profile
- AI-assisted campaign planning
- image generation
- short-form video generation
- voiceover generation
- dubbing and localization
- asset storage and versioning
- approval workflows
- publishing or export packaging
- performance linkage to engagement workflows

### Out of Scope for Initial Release

- full manual design editing comparable to Canva or Figma
- long-form documentary or ad production
- full autonomous posting without approval
- a marketplace of freelance editors
- end-to-end ad buying and media management
- broad stock media marketplace licensing inside the product

## Recommended Product Wedge

The sharpest first wedge is:

AI-generated short-form social content for agencies and SMBs, with asset storage, approvals, and Instagram-first publishing.

That wedge is better than “all content for all channels” because it matches:

- current product direction
- current engagement workflow strength
- short-form demand across SMBs
- current provider constraints for generated video

## Channel Strategy

### V1 Channels

- Instagram posts
- Instagram reels
- Instagram stories
- export packages for Facebook and YouTube Shorts

### V1.5 Channels

- direct Facebook publishing
- direct YouTube Shorts publishing
- basic cross-post packaging for TikTok

### Later Channels

- Threads
- LinkedIn
- email content packages
- landing page asset packs

## Core Workflow

### Default Workflow

1. User selects workspace or client.
2. User enters a campaign brief.
3. System generates a campaign plan.
4. User selects asset package type.
5. System generates content assets.
6. Assets are stored with metadata and versions.
7. User or client approves selected assets.
8. System publishes to the supported channel or exports the package.
9. Published asset is monitored for engagement.
10. Downstream inbox and attribution systems connect results to business outcomes.

### Repurposing Workflow

1. User selects an existing asset or campaign.
2. User requests a new version for a different channel, audience, or offer.
3. System rewrites caption, script, scene prompts, and CTA.
4. New versions are stored without losing historical lineage.

### Localization Workflow

1. User selects a video asset.
2. System transcribes audio.
3. User picks target language(s).
4. System generates localized captions and dubbed audio.
5. New localized asset versions are stored and routed for approval.

## Core Features

## 1. Workspace and Brand Kit

Each workspace should support:

- brand name
- offer catalog
- target audience notes
- banned phrases
- required phrases
- CTA library
- visual style preferences
- logo and brand assets
- channel defaults
- approval policy

The brand kit should shape generation behavior across copy, visuals, and voice.

## 2. Campaign Brief Intake

The brief form should capture:

- objective
- offer
- audience
- channel(s)
- asset types requested
- volume requested
- CTA
- tone
- campaign dates
- compliance or risk notes
- source materials

The brief should support attachments such as:

- product photos
- prior campaigns
- talking-head source videos
- testimonials
- brand references

## 3. Campaign Planning Engine

Before generating final assets, the system should produce a plan:

- angle matrix
- hook bank
- content themes
- script concepts
- CTA variants
- shot list suggestions
- distribution recommendations

This creates a higher-trust review point before the user spends budget on asset rendering.

## 4. Asset Generation

### Text Assets

- captions
- post copy
- reel scripts
- hook lists
- CTA variants
- comment reply suggestions

### Image Assets

- static promotional graphics
- thumbnails
- carousel slide images
- cover images

### Video Assets

- short-form video clips
- scene variants
- first-frame and last-frame guided clips
- aspect-ratio-specific variants

### Audio Assets

- voiceovers
- dubbed audio tracks
- subtitle transcript source

## 5. Asset Library

The product should maintain a structured asset library with:

- campaign folders
- asset types
- versions
- status
- creator metadata
- model/provider metadata
- prompts
- attachments
- publish linkage
- performance linkage

The asset library is a core product surface, not a secondary file browser.

## 6. Approval System

The approval workflow should support:

- draft
- in review
- approved
- rejected
- needs revision
- published
- archived

Approvals should work at:

- asset level
- campaign bundle level
- client workspace level

Client-facing approval links are important for agencies.

## 7. Publishing and Export

The system should support:

- Instagram-first publishing in the first release
- queued scheduling
- manual publish fallback
- asset export packages for unsupported channels
- channel-specific captions and media packaging

When direct publishing is not yet supported, the product should still create:

- correct dimensions
- subtitle files
- thumbnail
- caption text
- CTA text
- posting checklist

## 8. Distribution and Engagement Handoff

This product should not stop at publishing.

Published assets should connect to:

- inbox workflow
- comment and DM engagement
- CRM sync
- attribution

That means every published asset should be linkable to:

- workspace
- campaign
- source brief
- channel
- inbound engagement
- influenced leads

## AI Stack

## Google-First Generation Stack

The product should standardize on a Google-first stack for planning and video generation.

### Gemini

Use Gemini for:

- brief interpretation
- campaign planning
- hook generation
- caption generation
- script generation
- shot list generation
- prompt rewriting
- asset variant planning

Recommended default usage:

- `Gemini 2.5 Pro` for higher-value planning and complex brief understanding
- `Gemini 2.5 Flash` for lower-cost copy generation and high-volume variant generation

### Veo on Vertex AI

Use Veo for:

- text-to-video
- image-to-video
- first-frame / last-frame guided short video generation
- vertical and horizontal short-form scenes

Important product constraint:

The current Veo API shape is best suited for short clips, not full polished end-to-end ads.

Therefore the product should generate videos as scene units first, then assemble final assets through the workflow.

### ElevenLabs

Use ElevenLabs for:

- text-to-speech voiceovers
- dubbing into target languages
- speech-to-text for existing audio/video
- speaker-aware transcription

This is especially valuable for agencies and SMBs that want multilingual versions of one campaign.

## Asset Generation Architecture

The content studio should treat generation as a pipeline:

1. Brief understanding
2. Campaign planning
3. Script and prompt creation
4. Visual generation
5. Voiceover / dubbing generation
6. Subtitle and packaging generation
7. Approval
8. Publish or export

This is stronger than sending one unstructured prompt to one model.

## Product Constraints from Provider Capabilities

As of March 9, 2026:

- Veo 3.1 on Vertex AI supports text-to-video, image-to-video, prompt rewriting, and first/last-frame video generation.
- Veo 3.1 supports `16:9` and `9:16` aspect ratios, `720` and `1080` output, and short clips of `4`, `6`, or `8` seconds.
- Gemini 2.5 Pro and Gemini 2.5 Flash on Vertex AI accept multimodal input and output text, which makes them suitable for planning, script writing, review, and prompt generation.
- Gemini 2.5 Flash Image is available for image generation on Vertex AI.
- ElevenLabs supports production APIs for TTS, speech-to-text, and dubbing workflows.

Inference:

The right product strategy is to assemble scenes and variants into a campaign package, not promise one-shot long-form ad generation.

## Functional Requirements

## FR1: Brand Memory

The system must store brand and client guidance that can influence every generation request.

Examples:

- tone
- vocabulary
- prohibited claims
- visual references
- CTA rules
- industry-specific rules

## FR2: Structured Briefing

The system must require a structured brief before running expensive generation jobs.

The brief must be reusable and clonable.

## FR3: Campaign Plan Approval

The system should allow users to approve the campaign plan before generating final assets.

This reduces wasted model spend and low-quality outputs.

## FR4: Multi-Asset Job Creation

The system must support batch requests such as:

- 5 reel ideas
- 3 voiceover options
- 10 caption variants
- 4 carousel concepts

## FR5: Prompt and Provider Traceability

For every generated asset version, the system must store:

- provider
- model
- input prompt
- generation settings
- source brief
- source asset references
- creation timestamp

## FR6: Asset Versioning

The system must maintain version history and avoid destructive overwrite.

Users must be able to compare:

- original draft
- edited draft
- approved final
- localized versions

## FR7: Approval Routing

The system must support role-based approval assignment and client review.

## FR8: Publishing or Export

The system must create a publish-ready or export-ready package that includes:

- media file
- caption
- subtitle file
- thumbnail
- CTA copy
- posting metadata

## FR9: Repurposing

The system should support:

- resize for different aspect ratios
- rewrite for different channels
- localization
- different CTA versions
- different audience versions

## FR10: Downstream Linkage

Published assets must be linkable to:

- engagement
- inbox items
- CRM events
- attribution records

## Data Model Requirements

The product should include these high-level entities:

- Workspace
- BrandKit
- CampaignBrief
- CampaignPlan
- Asset
- AssetVersion
- GenerationJob
- ApprovalRequest
- Publication
- PerformanceSnapshot

### Recommended Asset Fields

- asset id
- workspace id
- campaign id
- asset type
- channel target
- language
- provider
- model
- storage location
- prompt
- prompt revision
- source asset ids
- approval status
- publish status
- created by
- created at

## User Experience Requirements

### For SMB Owners

The experience must feel simple:

- guided brief creation
- templates
- one-click generation packages
- easy approval
- clean asset library

### For Agencies

The experience must feel operational:

- multi-client workspace support
- reusable templates
- client-facing approval
- campaign lineage
- export / reporting

## Templates

The first release should ship with templates such as:

- product launch
- seasonal promotion
- testimonial campaign
- founder-led educational content
- offer reminder campaign
- local business appointment campaign

Templates are important because most SMB users do not start with a clean creative brief.

## Guardrails and Safety

Human approval should remain mandatory by default for:

- regulated industries
- medical or health claims
- financial claims
- legal claims
- before/after claims
- sensitive imagery

The system should support:

- banned phrase libraries
- required disclaimers
- per-client approval rules
- manual override
- audit logs

For regulated clients, the system should draft and package content, not publish risky claims autonomously.

## Non-Functional Requirements

- generation jobs must be asynchronous and durable
- every asset must be recoverable from storage
- provider failures must not lose user work
- approval actions must be auditable
- publishing state must be traceable
- prompt and output lineage must be queryable

## Success Metrics

### Product Metrics

- time from brief to first usable asset
- % of briefs that result in approved assets
- assets generated per workspace per month
- approval turnaround time
- publish rate from approved assets

### Business Metrics

- monthly active workspaces
- retained workspaces at 90 days
- campaigns produced per customer
- average number of assets published per client
- revenue expansion from higher-volume content customers

### Outcome Metrics

- increase in posting consistency
- reduction in external creative spend
- reduction in content production turnaround
- increase in downstream engagement volume

## MVP Recommendation

The strongest MVP for Content Studio is:

- workspace brand kit
- guided brief form
- campaign planning
- reel script generation
- Veo scene generation
- caption generation
- ElevenLabs voiceover
- asset library
- approval workflow
- Instagram-first publish or export package

Do not start with:

- full long-form video editor
- every social channel
- advanced collaboration suite
- autonomous bulk publishing
- heavy custom design tooling

## Rollout Plan

### Phase 1

- brand kit
- briefs
- campaign planning
- text assets
- short video scenes
- voiceovers
- asset library
- approvals

### Phase 2

- Instagram direct publishing
- export bundles for Facebook and YouTube Shorts
- localization and dubbing
- repurposing workflow

### Phase 3

- direct Facebook and YouTube publishing
- performance linkage
- distribution recommendations
- downstream engagement automation linkage

## Risks

### Risk 1: Becoming a Generic AI Wrapper

Mitigation:

- own the workflow, storage, approvals, and publishing

### Risk 2: Video Quality Expectations Too High

Mitigation:

- position Veo output as scene-level content generation, not instant polished commercials

### Risk 3: Asset Library Becomes a Mess

Mitigation:

- enforce structured metadata and campaign lineage

### Risk 4: Approval Work Is Too Manual

Mitigation:

- template campaigns
- pre-approved prompt packs
- reusable brand rules

### Risk 5: Publishing Breadth Kills Focus

Mitigation:

- keep V1 Instagram-first
- export for other channels first

## Open Questions

1. Should image generation also be standardized on Google-first models, or remain provider-pluggable?
2. Should the first publish action be direct Instagram publishing or human-assisted export packaging?
3. Should client approvals happen inside the app or via lightweight external review links first?
4. Should localization be in V1 or V1.5?
5. How much editing capability should exist before users need external tools?

## Recommendation

Build Content Studio as the creation and asset system that feeds the existing Social Revenue Ops engine.

The winning product is not:

“AI makes posts.”

The winning product is:

“One campaign brief becomes approved assets, consistent publishing, better engagement, and measurable pipeline.”

## Provider Assumptions and Sources

The provider assumptions in this document are based on official vendor documentation reviewed on March 9, 2026:

- Google Vertex AI Veo 3.1:
  - [Veo 3.1 docs](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models/veo/3-1-generate)
  - [Video generation overview](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/video/generate-videos)
- Google Gemini on Vertex AI:
  - [Gemini 2.5 Pro](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models/gemini/2-5-pro)
  - [Gemini 2.5 Flash](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models/gemini/2-5-flash)
  - [Gemini 2.5 Flash Image](https://cloud.google.com/vertex-ai/generative-ai/docs/models/gemini/2-5-flash-image)
- ElevenLabs:
  - [Text to Speech](https://elevenlabs.io/docs/overview/capabilities/text-to-speech)
  - [Speech to Text](https://elevenlabs.io/docs/capabilities/speech-to-text)
  - [Dubbing](https://elevenlabs.io/docs/capabilities/dubbing)
