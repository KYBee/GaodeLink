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

## UI Changes
- Change UI/UX only for the screens the user asked about. Keep every other screen's layout, copy, and style as it is.
- One PR changes one screen or one shared component. Put before/after screenshots (mobile and desktop) in the PR description.
- Data, link logic, and search-exposure work (metadata, sitemap) must not change what a visitor sees.
- Place detail has a single implementation: `src/components/PlaceDetail.tsx`. Both `/place/[slug]` and `/[region]/place/[slug]` render it; do not fork the screen per route.

## URLs and Search Exposure
- The canonical place URL is `/{region}/place/{slug}`. Slugs repeat across regions for chain stores, so internal links, the sitemap, and canonical tags all use the region-scoped URL through `placeCanonicalPath()`.
- `/place/{id}` and `/place/{slug}` stay as compatibility routes for links already shared. `/go/*` is excluded from indexing.
- Page titles and descriptions come from `src/lib/seo.ts`. New page types add a helper there and a line in `src/app/sitemap.ts`.
- The public site address is `SITE_URL` in `src/lib/site.ts` (override with `NEXT_PUBLIC_SITE_URL` when a custom domain is attached).

## Automated Content PRs
- Scheduled content work (blog posts, place data additions) opens a PR and never merges it. The user approves and merges.
- One PR per post or per data batch. The PR description lists the topic, the places linked, and every image with its source.
- Place ↔ post links come only from a post's front matter `places: [region/slug]`. The place card and place page pick up "가 본 후기" links from it automatically (`src/lib/placePosts.ts`), so do not add links by hand. Every `::place` in the body must also be in `places:`, and every key must exist in `data/`; `src/lib/blog.test.ts` fails otherwise. Links key on the post file name and the place slug, so renaming either needs both sides updated.
- Images: the user's own photos, or photos under a license that allows reuse (record the source URL and license in the PR). No scraped images. The one exception, chosen by the user on 2026-12-17: menu photos (only menus) from Dianping or similar may be captured for information, with the source given as a natural sentence with a link right before the photo, not a label line (`docs/09_BLOG_STYLE.md` section 9). A second exception, chosen by the user on 2026-12-17: a storefront photo from Dianping or a similar site may be used, with the source given as a sentence with a link before the photo, but only after the user approves it. Before using one, show the user (1) the original photo and its source page, then (2) the exact capture and crop you plan to use (what is cut out and what stays). Do not add it to a post until the user says yes to that crop. Details are in `docs/09_BLOG_STYLE.md` section 9. Food, review, receipt, and order-screen photos from other people are still not allowed.
- Text is written fresh. Do not paste from blogs or videos; put the reference links in the PR description, and keep only links readers would use in the body (`docs/05_CONTENT_POLICY.md`).
- Blog posts start from `docs/10_BLOG_TEMPLATE.md` and follow `docs/09_BLOG_STYLE.md`. Before publishing, check firsthand Korean travel blogs and relevant media, videos, or official material. Use sourced ordering tips without presenting them as the author's experience; state verified prices directly without narrating the research or screenshots; and link a video only if it actually features the same venue or branch, with a timestamp only after verifying that scene. Videos from other venues may inform food background without an inline video link. Keep the chosen `~다`체, distinguish the author’s impressions, other people’s opinions, and details visible in a photo, and do not force the same captions, section order, or closing menu list.
- Rules from the user's line-by-line review on 2026-12-17 (details in `docs/09_BLOG_STYLE.md` sections 3, 5, 6, 7, 8, 9): keep cross-checking every fact with three independent sources, but leave no source lists, `([출처](…))` links, `참고:` footers, or `~기준` parentheses in the body, and put the checked URLs in the PR description instead. Write every price as `38위안(대략 7,600원)` at 200 won per yuan, with no `대략`, `안팎`, or `쯤` on a verified yuan figure; an amount the user recalls from memory may keep `쯤` (`20위안(대략 4,000원)쯤`, `둘이서 6만 원쯤`). State when a price was checked once (photo caption, table, or the first sentence with that price), and do not present old prices as current. Do not name a dish from a photo alone. Add hanzi to Chinese place names. Keep the user's own taste remarks in their casual voice; for dishes the user ate but no longer remembers, take dish names and taste from Korean blog reviews of the same restaurant, rewritten and stated directly, not framed as `후기에서는 ~라고 한다`. Short recommendation endings in the user's voice such as `꼭 먹어 보길` are an allowed exception to `~다`체. Write `红烧肉` as `홍소육`, not `홍샤오로우`. Do not put a time marker such as `(2026년 12월 기준)` in a post title. Do not attach a sentence that only describes what a photo shows, drop facts readers do not need (floor area and the like), and keep a sentence that points at a photo next to that photo. A cover photo that sits under a `##` heading is shown only in that place and is not repeated under the title; only a cover placed before the first `##` heading (or one that is not in the body) is shown large under the title.
- Rules from the user's review on 2026-12-18 (details in `docs/09_BLOG_STYLE.md` sections 6, 7, 9): no `## 가기 전에` style tip sections or opening bullet lists in review posts, weave payment, hours and booking into the body; introduce a borrowed menu photo with why it is borrowed and that prices may have changed; fill menu tables generously from legible menu rows; convert units Korean readers do not use (两) into pieces; write 锅贴 as `군만두`; say what each dish is, and when the taste is not remembered and no review is found use a mild positive line and list those lines in the PR description; keep one video link at the first relevant moment instead of a list of timestamps; crop food photos around the food; blur faces but not back views.
- Do not publish photos showing identifiable faces unless the user approved that photo.

## AMap Links
- Generate map buttons, share-page navigation, and copied map URLs through `buildAmapLink()`. The only app-generated destination is `https://uri.amap.com/search`, including when a place has a POI ID or a legacy stored URL.
- Keep POI IDs as metadata. Do not reintroduce `/poidetail` or direct `ditu.amap.com` links. The old detail link triggered an AMap security challenge in production, including responses with HTTP 200.
- Keep the city's search code in the URL. Verify changes with `npm run validate`, `npm run test:unit`, and `npm run test:e2e` before merging. Browser tests check the app's outgoing URL independently of AMap's response.
- For a production release of link changes, verify the deployed URL on `gaodelink.pages.dev` after the `main` → `release` merge. Check that a POI-backed place and its share page start at the official search endpoint.
