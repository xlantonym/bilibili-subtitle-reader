# Project AGENTS.md

## Collaboration Rules

- Do not directly modify files under `archive/original/`.
- Do not overwrite any original local source script outside this repository.
- Functional changes must be made in `src/` first, then synchronized to `dist/`.
- Each round should focus on one small goal.
- UI changes must not affect the subtitle capture or parsing core logic.
- Before release, check for sensitive information such as cookies, tokens, account IDs, and private paths.
- Public README files must not include the user's private local file paths.

## Project Layout

- `src/`: development userscript.
- `dist/`: release-ready userscript copy.
- `archive/original/`: local private backup area for the original script; ignored by Git.
- `docs/`: audit notes, test plans, and release checklists.
- `assets/`: future public assets.
- `screenshots/`: future UI verification screenshots.
- `notes/`: implementation notes that are not release documentation.
