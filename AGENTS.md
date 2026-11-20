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

## AMap Links
- Generate map buttons, share-page navigation, and copied map URLs through `buildAmapLink()`. The only app-generated destination is `https://uri.amap.com/search`, including when a place has a POI ID or a legacy stored URL.
- Keep POI IDs as metadata. Do not reintroduce `/poidetail` or direct `ditu.amap.com` links. The old detail link triggered an AMap security challenge in production, including responses with HTTP 200.
- Keep the city's search code in the URL. Verify changes with `npm run validate`, `npm run test:unit`, and `npm run test:e2e` before merging. Browser tests check the app's outgoing URL independently of AMap's response.
- For a production release of link changes, verify the deployed URL on `gaodelink.pages.dev` after the `main` → `release` merge. Check that a POI-backed place and its share page start at the official search endpoint.
