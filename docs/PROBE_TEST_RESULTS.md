# Round 4.4 Probe Test Results

Date: 2026-06-24

## Test Goal

Round 4.4 focuses on subtitle resolver reliability and track management. The probe checked why videos with visible AI/CC subtitles can return no tracks, why multilingual tracks can be duplicated, and which functions should be changed before touching the userscript.

## Probe Cases

### Case A: BV1j4421A75F

- Known current video ids from user report: `bvid=BV1j4421A75F`, `aid=1750199039`, `cid=1427269968`.
- User manually confirmed that the Bilibili player shows AI/CC subtitles.
- Current script debug only records `x/v2/subtitle/web/view` failing with a non-JSON response, then `tracks=[]`.
- Local HTTP probe without browser cookies:
  - `x/v2/subtitle/web/view`: HTTP 200 but non-JSON response.
  - `x/player/wbi/v2`: JSON `code=0`, but `subtitle.subtitles` was empty in the non-browser probe.
  - `x/player/v2?bvid=...&cid=...`: JSON `code=0`, but no tracks in the non-browser probe.
  - `x/player/v2?aid=...&cid=...`: JSON `code=0`, but no tracks in the non-browser probe.
- Interpretation: the local probe cannot fully reproduce the authenticated browser state, but the script currently fails before using player APIs as first-class subtitle resolvers. Browser QA is still required after the patch.

### Case B: BV1Ay421h7tA

- Known current video ids from user report: `bvid=BV1Ay421h7tA`, `aid=1550357078`, `cid=1436289483`.
- User manually confirmed that the player shows AI/CC subtitles.
- Local HTTP probe result matched Case A:
  - `x/v2/subtitle/web/view`: HTTP 200 but non-JSON response.
  - `x/player/wbi/v2` and both `x/player/v2` variants: JSON `code=0` but no tracks in the non-browser probe.
- Interpretation: same resolver coverage problem as Case A; authenticated browser/network capture must be preserved and player APIs must be attempted in the subtitle resolver phase.

### Case C: BV1mmEd6pE1Y

- Known user result: `x/player/wbi/v2`, `x/player/v2?bvid=...`, and `x/player/v2?aid=...` each returned 12 tracks in browser debug.
- Current final `storeBrief.trackCount=36`, so three equivalent resolver responses were appended instead of merged.
- Local HTTP probe without browser cookies returned no tracks, but the user browser debug is sufficient to identify the merge bug.
- Expected after patch:
  - The same language/id track from multiple resolver sources is merged.
  - `resolverSources` records sources such as `player-wbi-v2`, `player-v2-bvid`, and `player-v2-aid`.
  - Chinese AI subtitle appears once and is selected by default.

### Case D: Homepage

- URL: `https://www.bilibili.com/`
- Existing Round 4.1/4.2/4.3 guard remains required.
- Expected after patch:
  - `loadSubtitles()` returns before page track, script, performance, or resolver scanning.
  - Homepage recommendation/preload resources are never treated as current-video subtitles.

### Case E: Previously Successful Video

- User previously reported a concrete video page with `rowCount=134` and a valid AI segment preview.
- Expected after patch:
  - Successful video-page resolver fallback continues to work.
  - Subtitle body parsing and AI segmentation remain unchanged.

## Current Code Probe Findings

- `buildSubtitleResolverUrl(info)` only builds `x/v2/subtitle/web/view`.
- `buildPlayerInfoUrls(info)` builds `x/player/v2?bvid=...&cid=...` and `x/player/v2?aid=...&cid=...`, but it is used only by `resolveChaptersFromPlayerInfo()`.
- `x/player/wbi/v2` is recognized by `isResolverUrl()` and may be accepted from performance entries, but it is not constructed as a first-class resolver candidate.
- `loadSubtitles()` resolver phase currently tries:
  - constructed `x/v2/subtitle/web/view`
  - matched performance resolver URLs
  - not the explicit player API fallbacks unless those URLs already appear in performance.
- `resolveTracksFromUrl(url)` records attempts in `state.debug.resolverAttempts`, but attempt metadata lacks `purpose`, `sourceType`, `subtitleFieldExists`, `extractedTrackKeys`, and pre/post dedupe counts.
- `addTrack(track)` appends to `store.tracks`; it does not upsert.
- `uniqueTracks(tracks)` uses the full normalized URL as the key, so equivalent tracks with different temporary query params or resolver variants are not merged.
- `currentTrack.matchCurrentVideo` can remain `unknown` because the track metadata does not consistently preserve resolver match information through add/unique/select.

## Root Causes Confirmed

1. Missed-track risk: `x/player/v2` and `x/player/wbi/v2` are not always attempted as subtitle resolvers. They can be limited to chapter resolution or only used if already captured from performance.
2. Duplicate-track bug: track dedupe uses full URL instead of a canonical subtitle identity such as `id_str`, `id + lan`, or sanitized URL path plus language.
3. Metadata loss: track merge/upsert does not preserve `resolverSources` or `matchCurrentVideo`, so consistency debug can show `unknown` even when resolver URLs matched the current video.
4. Debug observability gap: resolver attempts do not clearly separate subtitle resolver attempts from chapter attempts and do not show before/after dedupe counts.

## Modification Plan

- Add a resolver candidate builder that returns first-class subtitle resolver candidates:
  - `web-view`
  - `player-wbi-v2`
  - `player-v2-bvid`
  - `player-v2-aid`
  - current-video matched performance URLs
- Keep chapter attempts separate in `state.debug.chapterAttempts`.
- Replace full-URL track dedupe with canonical keys:
  - `id_str`
  - `id + lan`
  - sanitized subtitle URL host/path + lan
  - fallback label/kind/path.
- Merge duplicate tracks and preserve:
  - `resolverSources`
  - `matchCurrentVideo`
  - more complete `raw`
  - readable `url`
- Update default priority to prefer Chinese manual/CC, then Chinese AI, then English, then other translations, with missing URL tracks last.
- Add debug counters:
  - `finalTrackCountBeforeDedupe`
  - `finalTrackCountAfterDedupe`
  - `dedupeDroppedCount`
  - `dedupeKeysPreview`
  - `selectedTrackKey`
  - `selectedTrackReason`

## Planned Function Changes

- `buildSubtitleResolverUrl()`: keep as web-view URL builder.
- Add/replace resolver candidate builder for subtitle purposes.
- `resolveTracksFromUrl()`: accept source metadata, record richer resolver attempt fields, and preserve current-video match metadata on tracks.
- `scanPerformanceResolverUrls()`: keep strict current-video filtering.
- `extractTracksFromObject()`: preserve raw `id_str`, `lan_doc`, `ai_type`, and resolver source metadata.
- `addTrack()`: change append behavior to merge/upsert through canonical keys.
- `uniqueTracks()`: change full-URL dedupe to canonical identity dedupe.
- `getTrackPriority()` / `pickBestTrack()`: prefer Chinese tracks.
- `buildCurrentVideoConsistencyDebug()` / `copyDebugInfo()`: include new dedupe and selection metadata while keeping debug output sanitized.

## Risks

- Public unauthenticated probes may not reproduce authenticated browser subtitle menus.
- `x/player/wbi/v2` can require page/browser context on some videos; failure must remain non-blocking.
- Over-aggressive dedupe could merge tracks that differ only by language metadata if canonical keys are weak; therefore language is included in URL fallback keys.
- The non-video page guard must remain first in `loadSubtitles()`.

## Validation Plan

- Static validation:
  - userscript syntax check.
  - version and permission check.
  - resolver candidates include player APIs.
  - canonical keys do not include `auth_key`.
  - debug sanitization remains active.
  - homepage guard remains before all scans.
- Manual browser QA still required:
  - `BV1j4421A75F`
  - `BV1Ay421h7tA`
  - `BV1mmEd6pE1Y`
  - Bilibili homepage.

## Round 4.5 Addendum

Round 4.5 added a second audit after beta.8 browser QA showed that current-video resolver URL matching alone is not sufficient. See `docs/ROUND_4_5_TRACK_TRUST_NOTES.md` for the detailed audit.

Additional cases:

- Case F `BV1nkjg6GEH6`: player-v2 tracks matched current ids but subtitle body appeared unrelated to a jazz ambience title.
- Case G `BV1GWJg6KEF5`: multiple physical Chinese AI tracks with different `id_str` should collapse to one display entry.
- Case H `BV1QE586kEhE`: a trusted track existed but body rows parsed as empty; chapters were duplicated by resolver attempts.
- Case I `BV1vnJg6MEb6`: a strong WBI track existed but beta.8 selected/read a weak player-v2 alternative.

Round 4.5 patch intent:

- Add `sourceTrust`, `currentVideoProof`, `suspiciousReasons`, `displayGroupKey`, and display suppression fields to tracks.
- Make default selection trust-first, language-second.
- Suppress same-language same-kind alternatives in the normal UI while preserving debug summaries.
- Distinguish `no-track`, `low-confidence-track`, `track-found-body-empty`, `track-found-body-read-failed`, and `success` outcomes.
- Deduplicate chapters before they inflate `storeBrief.chapterCount`.
- Split resolver attempt fields so `parsedSubtitleRowCount` does not mean `chapterCount`.
