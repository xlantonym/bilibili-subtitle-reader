# Round 4.5 Track Trust Audit Notes

Date: 2026-06-24

## Goal

Round 4.5 addresses a beta.8 failure mode where resolver URLs can match the current `aid/cid/bvid`, but the returned subtitle track is still weak or suspicious. The goal is to add trust classification, display-level dedupe, weak fallback guards, body-empty diagnostics, and chapter dedupe without changing subtitle body parsing or AI segmentation.

## New QA Cases

### Case F: BV1nkjg6GEH6

- Current page ids match: `bvid=BV1nkjg6GEH6`, `aid=116757779974194`, `cid=39153501043`.
- `x/player/wbi/v2` returned no tracks.
- `x/player/v2?bvid` and `x/player/v2?aid` returned tracks and were considered current-video matched.
- Rows were parsed, but first rows mention McDonald's, chicken nuggets, burgers, and staff meals, which are suspicious for a jazz ambience title.
- Audit conclusion: current-video URL matching is not sufficient trust proof for constructed `player-v2` fallback tracks.

### Case G: BV1GWJg6KEF5

- Current page ids match and resolver tracks exist.
- Multiple Chinese AI tracks with different `id_str` were displayed.
- Audit conclusion: physical dedupe by `id_str` is correct, but UI needs display-level dedupe to suppress same-language alternatives.

### Case H: BV1QE586kEhE

- Strong-looking WBI/current track exists and subtitle URL path contains current `aid+cid`.
- Final subtitle row count is `0`.
- Chapters were duplicated from multiple resolver attempts (`28` instead of expected `7`).
- Audit conclusion: track-found-body-empty must be distinguished from no-track, and chapter append needs canonical dedupe.

### Case I: BV1vnJg6MEb6

- A strong WBI track exists with subtitle URL path containing current `aid+cid`.
- A weaker `player-v2-aid` track also exists and appears to be the actual body-read track in beta.8.
- Debug showed `selectedTrackKey` and top-level `currentTrack` mismatch.
- Audit conclusion: default selection must be trust-first and the selected track key must remain consistent through body read.

## Current Code Path

1. `buildSubtitleResolverCandidates(info)` constructs resolver candidates.
2. `resolveTracksFromUrl(url, meta)` requests resolver JSON and calls `extractTracksFromObject(json, 'resolver')`.
3. Tracks are passed to `addTrack(track)`, which currently merges physical duplicates by `canonicalKey`.
4. `scanPageTracks()` combines stored tracks, page state tracks, playinfo tracks, and script subtitle URLs.
5. `uniqueTracks(tracks)` performs physical dedupe and priority sorting.
6. `pickBestTrack(tracks)` selects the default track.
7. `selectTrack(track.id)` sets `state.currentTrack` and calls `rowsFromTrack(track)`.

## Why Beta.8 Still Fails

1. Physical dedupe keeps same-language tracks when their `id_str` differs. That is correct at the physical identity layer but noisy in the UI.
2. `pickBestTrack()` prioritizes language before trust. A weak Chinese `player-v2` track can beat a stronger WBI/captured track if ordering or metadata changes.
3. `current-video match` only proves the resolver URL matched current ids. It does not prove the subtitle body belongs to the current video.
4. `selectedTrackKey` is recorded before `selectTrack()`, but no explicit consistency check ties the selected key, current track key, and body-read track key together.
5. `rowsFromTrack()` returns an empty array for body-empty cases, but the UI/debug does not distinguish body-empty from no-track or low-confidence-track.
6. Chapters are appended from multiple resolver attempts and only normalized later in some read paths; the stored debug count can inflate.

## Missing Trust Model

Current code has:

- `matchCurrentVideo`
- `matchCurrentVideoReason`
- `resolverSources`
- `canonicalKey`

Current code does not have:

- `sourceTrust`
- `currentVideoProof`
- `suspiciousReasons`
- `displayGroupKey`
- `isDisplaySuppressed`
- `suppressedAlternativeTracks`
- trust-first default selection
- body-read diagnostics

## Required Changes

Functions to change:

- `normalizeTrackForStore()`
- `mergeTracks()`
- `uniqueTracks()`
- `pickBestTrack()`
- `loadSubtitles()`
- `selectTrack()`
- `rowsFromTrack()` wrapper diagnostics only, not parsing logic
- `addChapters()` / `normalizeChapters()`
- `buildCurrentVideoConsistencyDebug()`
- `copyDebugInfo()`

Functions not to change:

- subtitle row extraction strategy in `extractRowsDeep()`
- `rowsFromTrack()` parsing strategy itself
- `formatAIOutput()` and segmentation helpers
- `copyText()`
- `downloadTxt()`
- UI drag/resize foundation
- settings and More options view structure
- non-video page guard

## Proposed Trust Rules

- `strong`: WBI/performance-WBI matched current ids; captured subtitle URL on current supported page; subtitle URL path contains current `aid+cid`.
- `medium`: constructed `player-v2-bvid` or `player-v2-aid` matched current ids, has readable subtitle URL, and has no conflict.
- `weak`: only constructed player-v2 match exists, subtitle URL path does not contain current ids, or same display group has stronger alternatives.
- `suspicious`: player-v2-only alternatives conflict, WBI returned zero while player-v2 returned multiple same-language tracks, or music/ambience title plus weak player-v2 rows look like unrelated spoken/food/game content.

## Proposed Display Dedupe

Physical dedupe remains based on canonical keys. Display dedupe groups tracks by normalized language, label, AI/manual kind, and broad label category. Only the best track per display group is shown in the normal UI. Suppressed alternatives remain in debug.

## Proposed Selection Rule

Default selection must prefer trust before language:

1. `strong` Chinese.
2. `medium` Chinese.
3. `strong` English/original.
4. `medium` English/original.
5. other `strong`/`medium`.
6. `weak`/`suspicious` are not auto-selected unless the user manually chooses them.

## Body-Empty Handling

When a strong/medium `currentTrack` exists but `rowsFromTrack(track)` returns no rows, status should become `track-found-body-empty`, not no-track. Debug should record `bodyReadDebug` with sanitized URL host/path, request outcome if known, parse row count, and error type/brief if any.

## Chapter Dedupe

Chapter canonical key should use normalized title plus rounded start/end time. Store-level chapter append should dedupe immediately, and debug should expose before/after/dropped counts.

## Validation Needs

Manual browser QA is still required for Cases F/G/H/I because local unauthenticated HTTP probes do not include the user's player/session state.
