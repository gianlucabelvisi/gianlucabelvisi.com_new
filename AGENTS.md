# Gianluca’s blog · project memory

This directory is the Next.js Pages Router site for gianlucabelvisi.com. Run npm commands here. Use CLAUDE.md for background and check current code for details, especially where older articles describe earlier designs.

## Where to start

- For article prose use the existing `gianluca-blog-voice` skill. For MDX integration, series, assets and visibility use `gianluca-blog-posts`.
- For interactive pages, cards and navigation use `gianluca-blog-projects`. The existing `apartment-3d` skill covers the Copenhagen model specifically.
- For discovery work trace `pages/index.tsx` through HomeHero, Shelf, cards and TitleSheet. Browse lands on `/archive`. Series and project sheets have shareable query URLs. Keep browser Back and phone navigation in mind.
- Check dark-only route changes in both `lib/routes.ts` and the pre-paint script in `pages/_document.tsx`. Test a direct load as well as client navigation.

## Editorial memory

The archive mixes personal experiments, historical serials, annual retrospectives and very short jokes. Match the form to the piece. In `posts/2021/sweatpants` the entire joke depends on sustaining a breakup letter. In `posts/2021/9barista` technical detail feeds an escalating obsession. The Sforza installments reward readers for remembering earlier punchlines. The books posts change the opening joke each year while keeping the yearly ritual.

Treat hidden material cautiously. The home styling draft explicitly flags invented details and missing facts. Check the current file before using it as a source. Hidden posts can still be opened directly. Keep unpublished personal details out of public summaries.

## Local checks

Use `npm run dev` for preview, `npm run typecheck` and `npm run lint` for code, and `npm run build` for static route and MDX changes. Dev and build copy images. `npm run convex` pushes backend changes on save and `npm run deploy` deploys them. Keep those separate from local verification.
