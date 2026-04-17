# Project Agent Rules

These rules apply to all automated changes in this repository.

## Workflow
- Always create a new branch for work (no direct commits to `main`).
- Open a PR for changes and merge via PR.
- PR description should be written in Korean.
- PR description should be concise Markdown focused on high-level changes.
- Do not dump exhaustive changed-file lists in PR description unless explicitly requested.

## Commits
- Use gitmoji in commit messages (e.g. `✨ feat: ...`).

## Communication
- Summarize changes and list files touched before requesting review/merge.

## UI Stability
- Do not change UI/UX unless the user explicitly asks for a UI change.
- Never infer UI/UX changes from context; if UI change is not explicitly requested, keep existing UI exactly as-is.
- Prioritize data/model/link logic fixes without touching layout, copy, style, or component structure.
