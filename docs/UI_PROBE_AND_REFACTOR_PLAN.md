# UI Probe and Refactor Plan

Date: 2026-06-23  
Scope: audit, UI probe, and staged refactor planning for the Bilibili Subtitle Reader userscript.

This document is a sanitized public summary. Private local source paths and machine-specific workspace paths have been removed.

## Initial Audit Summary

- The project started from a local userscript backup.
- The original script was preserved separately before development copies were created.
- The userscript contains these major areas:
  - metadata block
  - floating button and main panel UI
  - subtitle track discovery
  - subtitle resolver requests
  - subtitle row parsing
  - copy and TXT download actions
  - status/toast messages
  - local UI settings
  - drag/resize interaction added in later rounds
  - theme follow logic added in later rounds

## Bilibili UI Probe Summary

The UI direction was based on Bilibili page styling rather than a generic dark glass utility panel.

### Light Mode

- Panel background: `#ffffff`
- Soft background: `#f6f7f8` / `#f1f2f3`
- Border: `#e3e5e7`
- Main text: `#18191c`
- Secondary text: `#61666d`
- Muted text: `#9499a0`
- Primary blue: `#00aeec`

### Dark Mode

- Panel background: `#242628`
- Content background: `#202123`
- Border: `#2f3134`
- Main text: `#e7e9eb`
- Secondary text: `#a2a7ae`
- Muted text: `#757a81`
- Primary blue remains `#00aeec`

### Shape and Layering

- Panel radius: 8-10px.
- Button radius: 6-8px.
- Shadows should be light and not glassmorphism-heavy.
- Floating tools should look close to Bilibili utility controls.
- Main UI should keep common actions visible and move rare actions into a secondary view.

## UI Guidelines

### Main Panel

- Default view should show:
  - title
  - concise status
  - core actions
  - subtitle text area
  - simple count/segment status
- Avoid exposing API URLs, resolver internals, raw debug JSON, cookies, tokens, or long technical explanations to normal users.

### Buttons

- Primary actions:
  - Read subtitles
  - Copy segmented
  - Download TXT
- Secondary actions:
  - Copy plain text
  - Copy with timestamps
  - Copy debug info
- Debug copy should be visually weaker and placed in More options.

### Floating Entry

- Use a small bordered capsule with the label `字幕`.
- Keep it draggable.
- Avoid large shadows or strong page obstruction.

### Status Text

Recommended user-facing states:

- Open a video page, then click Read subtitles.
- Searching for subtitles.
- Loaded subtitle lines.
- No readable AI/CC subtitles were found.
- Subtitle source confidence is low.
- A subtitle track was found, but no subtitle rows were parsed.
- Copied.
- TXT downloaded.

## Refactor Rounds

### Round 1: Project Structure

- Create `src/`, `dist/`, `docs/`, `assets/`, `screenshots/`, `notes/`.
- Preserve original local backup.
- Create README, changelog, test plan, release checklist, and `.gitignore`.

### Round 2: Main UI Refresh

- Move to Bilibili-like light/dark styling.
- Reduce technical text in normal UI.
- Add CSS variables for later theme work.

### Round 3: Settings View

- Add independent settings view.
- Add theme setting: auto, light, dark.
- Add UI language setting: Chinese and English.
- Save settings locally.

### Round 4: Interaction and Track Reliability

- Add draggable/resizable floating panel.
- Add More options view.
- Prevent homepage/preload subtitle misreads.
- Add sanitized debug output.
- Add resolver fallback, track dedupe, track trust, display dedupe, and weak fallback guards.

### Round 5: Packaging

- Sync `src` to `dist`.
- Clean public documentation.
- Remove private paths and raw debug content.
- Check metadata, permissions, privacy notes, and release checklist.

## Recommended Public Structure

```text
bilibili-subtitle-reader/
├── README.md
├── README.zh-CN.md
├── CHANGELOG.md
├── LICENSE
├── AGENTS.md
├── src/
│   └── bilibili-subtitle-reader.user.js
├── dist/
│   └── bilibili-subtitle-reader.user.js
├── docs/
│   ├── TEST_PLAN.md
│   ├── RELEASE_CHECKLIST.md
│   ├── QA_NOTES.md
│   ├── PROBE_TEST_RESULTS.md
│   └── ROUND_4_5_TRACK_TRUST_NOTES.md
├── assets/
├── screenshots/
└── notes/
```

`archive/original/` may exist locally as a private backup area and should be ignored by Git.
