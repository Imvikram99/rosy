# Asset Schema: Content Studio Data Model

## Document Status

Draft

## Purpose

This document defines the recommended data model for Content Studio.

It covers:

- primary entities
- relationships
- lifecycle states
- storage conventions
- indexing guidance
- schema rules that support versioning, approvals, publishing, and downstream attribution

This schema is designed to extend the existing Social Revenue Ops workspace model, not replace it.

## Design Goals

- one logical asset can have many immutable versions
- campaign lineage must be preserved
- approvals and publishing must reference exact versions
- provider/model metadata must be queryable
- binary files must live in object storage, not the relational database
- the schema must support reuse, localization, and repurposing

## Relationship to Existing Schema

This schema assumes the existing platform already has:

- `User`
- `Workspace`
- `WorkspaceMembership`
- audit/event models
- integration connection models

The content studio schema should be additive.

## Core Concepts

### Brief

A structured input describing the campaign goal, audience, offer, and content needs.

### Campaign

A campaign is the top-level unit of planning and production. It can own many assets.

### Asset

A logical content object such as:

- a reel
- a thumbnail
- a caption set
- a voiceover track
- a carousel

### Asset Version

An immutable snapshot of a specific asset output or revision.

### Generation Job

An asynchronous request to produce or transform content.

### Publication

A record of a publish or export action tied to a specific asset version.

## High-Level ERD

```mermaid
erDiagram
    Workspace ||--o{ BrandKit : has
    Workspace ||--o{ CampaignBrief : has
    Workspace ||--o{ Campaign : has
    CampaignBrief ||--o{ CampaignPlan : produces
    Campaign ||--o{ Asset : owns
    Asset ||--o{ AssetVersion : has
    AssetVersion ||--o{ AssetFile : references
    AssetVersion ||--o{ GenerationJob : created_by
    AssetVersion ||--o{ ApprovalRequest : reviewed_in
    AssetVersion ||--o{ Publication : published_as
    AssetVersion ||--o{ AssetRelation : links
    Publication ||--o{ PerformanceSnapshot : accumulates
```

## Enums

## AssetType

- `campaign_plan`
- `caption_set`
- `script`
- `hook_bank`
- `image`
- `thumbnail`
- `video_scene`
- `video_comp`
- `audio_voiceover`
- `audio_dub`
- `subtitle`
- `export_bundle`

## AssetStatus

- `draft`
- `in_review`
- `approved`
- `rejected`
- `published`
- `archived`

## AssetVersionStatus

- `generating`
- `ready`
- `failed`
- `approved`
- `rejected`
- `superseded`
- `published`

## GenerationJobStatus

- `queued`
- `running`
- `succeeded`
- `failed`
- `cancelled`
- `dead_letter`

## GenerationJobType

- `brief_ingest`
- `campaign_plan`
- `copy_generate`
- `image_generate`
- `video_generate`
- `voiceover_generate`
- `dub_generate`
- `transcript_generate`
- `subtitle_generate`
- `thumbnail_generate`
- `export_bundle_generate`
- `repurpose_asset`

## ApprovalStatus

- `pending`
- `approved`
- `rejected`
- `needs_revision`
- `expired`

## PublicationStatus

- `scheduled`
- `publishing`
- `published`
- `failed`
- `cancelled`
- `exported`

## ChannelTarget

- `instagram_post`
- `instagram_reel`
- `instagram_story`
- `facebook_post`
- `youtube_short`
- `tiktok_export`
- `generic_export`

## FileKind

- `source_upload`
- `generated_media`
- `thumbnail`
- `subtitle_vtt`
- `subtitle_srt`
- `transcript_json`
- `waveform_json`
- `preview_image`
- `preview_video`
- `export_zip`

## ProviderName

- `google`
- `elevenlabs`
- `internal`
- `manual`

## ModelFamily

- `gemini_2_5_pro`
- `gemini_2_5_flash`
- `veo`
- `elevenlabs_tts`
- `elevenlabs_dubbing`
- `manual_edit`

## Entity Definitions

## 1. BrandKit

Purpose:

Stores reusable brand and compliance context for a workspace or client.

Recommended fields:

- `id`
- `workspace_id`
- `name`
- `is_default`
- `tone_notes`
- `visual_style_notes`
- `required_phrases_json`
- `banned_phrases_json`
- `cta_library_json`
- `compliance_rules_json`
- `default_language`
- `created_by_user_id`
- `created_at`
- `updated_at`

Indexes:

- `(workspace_id, is_default)`
- `(workspace_id, created_at desc)`

## 2. CampaignBrief

Purpose:

Stores the structured user input that initiates content production.

Recommended fields:

- `id`
- `workspace_id`
- `brand_kit_id`
- `title`
- `objective`
- `offer_summary`
- `target_audience`
- `channel_targets_json`
- `asset_request_json`
- `cta`
- `tone`
- `risk_notes`
- `schedule_window_starts_at`
- `schedule_window_ends_at`
- `source_material_summary`
- `status`
- `created_by_user_id`
- `created_at`
- `updated_at`

Indexes:

- `(workspace_id, created_at desc)`
- `(workspace_id, status, created_at desc)`

## 3. Campaign

Purpose:

Top-level production container linking a brief, plan, assets, approvals, and publications.

Recommended fields:

- `id`
- `workspace_id`
- `campaign_brief_id`
- `brand_kit_id`
- `name`
- `campaign_type`
- `status`
- `primary_channel`
- `language`
- `owner_user_id`
- `approved_plan_version_id`
- `created_at`
- `updated_at`

Indexes:

- `(workspace_id, created_at desc)`
- `(workspace_id, status, updated_at desc)`
- `(campaign_brief_id)`

## 4. CampaignPlan

Purpose:

Stores the AI-generated or manually revised campaign plan before asset generation.

Recommended fields:

- `id`
- `workspace_id`
- `campaign_id`
- `campaign_brief_id`
- `version_number`
- `status`
- `plan_markdown`
- `plan_json`
- `provider`
- `model_family`
- `prompt_text`
- `response_summary`
- `created_by_job_id`
- `created_by_user_id`
- `approved_by_user_id`
- `approved_at`
- `created_at`

Constraints:

- unique `(campaign_id, version_number)`

Indexes:

- `(campaign_id, created_at desc)`
- `(workspace_id, status, created_at desc)`

## 5. Asset

Purpose:

Represents the logical content object. It is the stable identifier across versions.

Recommended fields:

- `id`
- `workspace_id`
- `campaign_id`
- `asset_type`
- `name`
- `channel_target`
- `language`
- `status`
- `current_version_id`
- `parent_asset_id`
- `source_campaign_plan_id`
- `is_template_derived`
- `created_by_user_id`
- `created_at`
- `updated_at`

Rules:

- one asset can have many versions
- `current_version_id` points to the latest active version, not necessarily the approved one

Indexes:

- `(workspace_id, campaign_id, asset_type)`
- `(workspace_id, status, updated_at desc)`
- `(parent_asset_id)`

## 6. AssetVersion

Purpose:

Stores the immutable version snapshot of an asset.

Recommended fields:

- `id`
- `workspace_id`
- `asset_id`
- `campaign_id`
- `version_number`
- `status`
- `provider`
- `model_family`
- `generation_mode`
- `prompt_text`
- `system_prompt_text`
- `generation_settings_json`
- `source_brief_snapshot_json`
- `source_asset_ids_json`
- `derived_from_version_id`
- `primary_file_id`
- `preview_file_id`
- `transcript_file_id`
- `subtitle_file_id`
- `thumbnail_file_id`
- `duration_seconds`
- `width_px`
- `height_px`
- `language`
- `approval_required`
- `published_at`
- `created_by_job_id`
- `created_by_user_id`
- `created_at`

Constraints:

- unique `(asset_id, version_number)`

Indexes:

- `(asset_id, created_at desc)`
- `(workspace_id, status, created_at desc)`
- `(campaign_id, asset_id, version_number desc)`
- `(derived_from_version_id)`

## 7. AssetFile

Purpose:

Maps an asset version to concrete binary files in object storage.

Recommended fields:

- `id`
- `workspace_id`
- `asset_version_id`
- `file_kind`
- `storage_bucket`
- `storage_key`
- `mime_type`
- `file_size_bytes`
- `checksum_sha256`
- `width_px`
- `height_px`
- `duration_seconds`
- `language`
- `is_primary`
- `created_at`

Rules:

- one asset version can have many files
- exactly one file should usually be marked `is_primary=true` for primary media

Constraints:

- unique `(asset_version_id, file_kind, storage_key)`

Indexes:

- `(asset_version_id, created_at asc)`
- `(workspace_id, file_kind, created_at desc)`
- `(checksum_sha256)`

## 8. GenerationJob

Purpose:

Tracks asynchronous work that creates or transforms content.

Recommended fields:

- `id`
- `workspace_id`
- `campaign_id`
- `asset_id`
- `asset_version_id`
- `campaign_brief_id`
- `campaign_plan_id`
- `job_type`
- `status`
- `provider`
- `model_family`
- `request_fingerprint`
- `queue_name`
- `attempt_count`
- `error_code`
- `error_message`
- `input_json`
- `output_summary_json`
- `started_at`
- `completed_at`
- `created_by_user_id`
- `created_at`
- `updated_at`

Constraints:

- unique `(workspace_id, request_fingerprint)`

Indexes:

- `(workspace_id, status, created_at desc)`
- `(campaign_id, created_at desc)`
- `(asset_version_id)`
- `(queue_name, status, created_at asc)`

## 9. ApprovalRequest

Purpose:

Tracks review work for an asset version or campaign plan.

Recommended fields:

- `id`
- `workspace_id`
- `campaign_id`
- `asset_version_id`
- `campaign_plan_id`
- `approval_type`
- `status`
- `requested_by_user_id`
- `assigned_to_user_id`
- `external_reviewer_email`
- `review_comment`
- `decision_comment`
- `decision_by_user_id`
- `decision_at`
- `expires_at`
- `created_at`
- `updated_at`

Rules:

- approval can target a campaign plan or an asset version
- if both are null or both are set, the record is invalid

Indexes:

- `(workspace_id, status, created_at desc)`
- `(assigned_to_user_id, status, created_at asc)`
- `(asset_version_id)`
- `(campaign_plan_id)`

## 10. Publication

Purpose:

Represents a publish or export action for a specific asset version.

Recommended fields:

- `id`
- `workspace_id`
- `campaign_id`
- `asset_id`
- `asset_version_id`
- `channel_target`
- `status`
- `publication_mode`
- `scheduled_for`
- `published_at`
- `external_publication_id`
- `external_account_id`
- `caption_text`
- `publish_payload_json`
- `publish_result_json`
- `error_message`
- `created_by_user_id`
- `created_at`
- `updated_at`

Rules:

- one asset version may have many publications across channels
- one publication references exactly one version

Indexes:

- `(workspace_id, status, scheduled_for asc)`
- `(asset_version_id, created_at desc)`
- `(external_publication_id)`

## 11. PerformanceSnapshot

Purpose:

Stores performance metrics for a publication over time.

Recommended fields:

- `id`
- `workspace_id`
- `publication_id`
- `captured_at`
- `views_count`
- `likes_count`
- `comments_count`
- `shares_count`
- `saves_count`
- `clicks_count`
- `engagement_rate`
- `metrics_json`

Constraints:

- unique `(publication_id, captured_at)`

Indexes:

- `(publication_id, captured_at desc)`
- `(workspace_id, captured_at desc)`

## 12. AssetRelation

Purpose:

Captures lineage between assets and versions.

Examples:

- script derived from brief
- voiceover derived from script
- subtitle derived from transcript
- localized asset derived from source video
- thumbnail derived from video scene

Recommended fields:

- `id`
- `workspace_id`
- `from_asset_version_id`
- `to_asset_version_id`
- `relation_type`
- `metadata_json`
- `created_at`

Constraints:

- unique `(from_asset_version_id, to_asset_version_id, relation_type)`

Indexes:

- `(from_asset_version_id)`
- `(to_asset_version_id)`

## Suggested Lifecycle Rules

## Asset Lifecycle

1. Asset created in `draft`
2. First version created in `generating`
3. Version becomes `ready` or `failed`
4. Approved version marks asset `approved`
5. Publication marks asset `published`
6. Replaced assets may later become `archived`

## Approval Lifecycle

1. `pending`
2. `approved` or `rejected` or `needs_revision`
3. `expired` if no decision in time window

## Publication Lifecycle

1. `scheduled`
2. `publishing`
3. `published` or `failed`
4. `exported` for manual cross-channel bundle generation

## Versioning Rules

- asset versions are immutable
- manual edits create a new version
- approval always targets a single version
- publishing always references a single approved version
- derivative artifacts should be stored as files or sibling assets depending on whether they are independently reviewable

## When To Use Files vs New Assets

Use `AssetFile` when the output is a supporting artifact:

- thumbnail
- transcript
- subtitle file
- preview

Create a new `Asset` when the output is a first-class reusable object:

- localized dubbed video
- repurposed short
- cover art intended for separate review
- new caption set for another channel

## Storage Conventions

Recommended object storage key pattern:

`workspace/{workspaceId}/campaign/{campaignId}/asset/{assetId}/version/{versionId}/{fileKind}/{filename}`

Examples:

- `workspace/ws_1/campaign/cmp_2/asset/as_9/version/av_12/generated_media/video.mp4`
- `workspace/ws_1/campaign/cmp_2/asset/as_9/version/av_12/subtitle_vtt/captions.vtt`

Rules:

- never reuse a storage key for a new version
- store checksum on upload
- do not mark a version `ready` until required files are persisted

## Query Patterns to Support

The schema should make these queries efficient:

- list all campaigns for a workspace
- list all assets in a campaign by status and type
- get the latest approved version for an asset
- get all publications for a version
- get all files for a version
- get all assets derived from another version
- get approval queue for a workspace
- get failed generation jobs by campaign
- get content performance by campaign or channel

## Suggested SQL-Level Constraints

- foreign keys should use `on delete cascade` from workspace -> campaigns -> assets -> versions where appropriate
- `current_version_id` should reference an existing version of the same asset
- exactly one primary file per version should be enforced in app logic or partial unique index
- approval target integrity should be enforced in app logic and later moved to database constraints if practical

## Recommended Index Additions

High-value indexes:

- `(workspace_id, campaign_id, status)` on `Asset`
- `(asset_id, version_number desc)` on `AssetVersion`
- `(workspace_id, job_type, status, created_at desc)` on `GenerationJob`
- `(workspace_id, channel_target, status, scheduled_for)` on `Publication`
- `(publication_id, captured_at desc)` on `PerformanceSnapshot`

## Schema Boundaries

Keep these out of the content schema:

- raw provider API payload archives beyond what is needed for audit/debug
- full binary data in the database
- free-form version history blobs when structured relations exist

## Integration with Revenue Ops Schema

Content Studio should link outward to the existing platform via:

- `Publication.external_publication_id`
- workspace-level channel account metadata
- downstream event mapping tables if needed later

Recommended future linkage:

- published asset -> inbound event
- inbound event -> conversation item
- conversation item -> CRM sync / attribution record

This is how content performance eventually ties to revenue outcomes.

## Open Questions

1. Should campaign plan approvals reuse `ApprovalRequest` or have a dedicated plan approval table?
2. Should client review links be stored directly on `ApprovalRequest` or in a separate share-token model?
3. Should publish caption text live on `Publication` only or also be materialized as a sibling `caption_set` asset version?
4. Should manual edits to generated media be represented as `provider=manual` asset versions or separate imported assets?
5. At what stage should performance snapshots roll up into campaign-level aggregates?

## Recommendation

Implement the schema around three core rules:

1. `Asset` is the logical thing.
2. `AssetVersion` is the immutable snapshot.
3. `Publication` always references a specific version.

That model is the cleanest foundation for approvals, publishing, reuse, and attribution.
