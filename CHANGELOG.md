# Changelog

## v0.4.0-rc.1

- Prepared repository for GitHub public packaging.
- Synced tested userscript from `src/` to `dist/`.
- Cleaned documentation and release notes.
- Added or refreshed bilingual README files.
- Added privacy and permission notes.
- Removed the userscript `@connect *` wildcard; explicit Bilibili API and subtitle/CDN domains remain.
- Added MIT License.
- Updated `.gitignore` to keep local original backups and temporary debug files out of Git.
- Kept subtitle resolver, track trust, and UI behavior unchanged from the latest beta.
- No new permissions were added.
- `archive/original/` was not modified.

## v0.4.0-beta.9

- Added track source trust classification for subtitle tracks.
- Downgraded weak player-v2 fallback tracks when stronger evidence is missing.
- Added display-level dedupe to suppress same-language duplicate tracks.
- Changed default track selection to prefer trusted tracks before language preference.
- Added low-confidence fallback messaging for possible subtitle tracks that need player-menu capture.
- Added debug summaries for trust, display dedupe, weak fallback, body read, selection consistency, and suppressed alternatives.
- Added chapter dedupe to avoid repeated resolver chapter lists.
- Split resolver attempt fields so parsed subtitle rows are not confused with chapter counts.
- Kept subtitle body parsing and AI segmentation unchanged.
- Kept homepage/non-video guard.
- Did not sync changes to `dist/`.

## v0.4.0-beta.8

- Fixed missed subtitle tracks on videos where `x/v2/subtitle/web/view` returns non-JSON.
- Added `x/player/wbi/v2` and `x/player/v2` as first-class subtitle resolver fallbacks.
- Separated subtitle resolver attempts from chapter attempts.
- Reworked track canonical keys and deduplication.
- Merged duplicate tracks returned by multiple resolver sources.
- Preserved resolver source and current-video match metadata on tracks.
- Fixed default track priority to prefer Chinese subtitles.
- Added probe test notes for missed-track and duplicate-track cases.
- Kept non-video page guard.
- Did not change subtitle body parsing or AI segmentation.
- Did not sync changes to `dist/`.

## v0.4.0-beta.7

- Synchronized debug/version output with the userscript version.
- Added sanitized debug output to mask auth keys, tracking parameters, and temporary request tokens.
- Added current-video consistency diagnostics to help identify title/subtitle mismatches.
- Improved resolver failure debug fields for non-JSON responses without changing fallback behavior.
- Added bilingual Chinese/English maintenance comments across key modules.
- Kept the non-video page guard to prevent homepage/preload subtitle misreads.
- Kept the rect-based drag/resize foundation.
- Did not change subtitle parsing or segmentation core logic.
- Did not sync changes to `dist/`.

## v0.4.0-beta.6

- Replaced the panel movement and resizing foundation with a rect-based implementation.
- Fixed draggable behavior for the floating entry and panel header.
- Fixed panel resizing with right, bottom, and corner resize handles.
- Saved panel rect locally for position and size persistence.
- Refined the floating entry as an inverse-theme bordered capsule.
- Reorganized the More options view into clearer grouped sections.
- Kept the non-video page guard to prevent homepage/preload subtitle misreads.
- Did not change subtitle parsing core logic.
- Did not sync changes to `dist/`.

## v0.4.0-beta.5

- Fixed accidental subtitle reads from recommended or preloaded video resources on non-video pages.
- Allowed subtitle reading only on specific video playback pages.
- Tightened performance resolver URL filtering to avoid mixing in resources from other videos.
- Fixed floating icon and main panel drag interactions.
- Added bottom-right resizing for the main panel.
- Saved panel size locally.
- Changed the floating entry label from `字` to `字幕`.
- Did not change the subtitle parsing core logic.
- Did not sync changes to `dist/`.

## v0.4.0-beta.4

- Added draggable movement for the floating icon.
- Added draggable movement for the main panel.
- Saved dragged positions locally.
- Added position reset in the settings view.
- Added a More options view.
- Moved copy plain text, copy with timestamps, and copy debug info into More options.
- Did not change the subtitle reading core logic.
- Did not sync changes to `dist/`.

## v0.4.0-beta.3

- Added an independent settings view inside the existing panel.
- Added theme settings: auto, light, and dark.
- Added UI language switching: Chinese and English.
- Saved settings locally with `localStorage`.
- Did not change the subtitle reading core logic.
- Did not sync changes to `dist/`.

## v0.4.0-beta.2

- Optimized the main panel visual style.
- Adjusted the UI to better match Bilibili light and dark page styles.
- Simplified user-visible status messages.
- Reduced default exposure of diagnostic details in normal user flows.
- Did not change the subtitle capture, parsing, request, copy, or download core logic.

## v0.4.0-beta.1

- Organized the project structure for future GitHub publishing.
- Standardized userscript file names under `src/` and `dist/`.
- Added original script backup under `archive/original/`.
- Updated only the userscript metadata block for the development and distribution copies.
- Added README, Chinese README, test plan, release checklist, project AGENTS rules, and `.gitignore`.
- Did not change the subtitle capture, parsing, UI, copy, or download logic.

## v0.3.6

- Original version from the user's local userscript.
