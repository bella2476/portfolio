# Bella Morehead — Portfolio

Personal portfolio for Bella Morehead, Product Design Manager based in Dublin.
It shows selected projects from Intercom, Verizon Connect and Each&Other, each with a case study.

## Current build (since 2026-11-13)
The site was rebuilt from the "Summit simplified" design in the Portfolio Directions canvas
(claude.ai artifact). The previous Astro scaffold, design-spec.md and assets are archived in
`_archive/2026-11-13-pre-summit/` (no git in this folder, so that copy is the backup).

**This local site is the source of truth (decided 2026-11-13).** The canvas is no longer kept
in sync; make all content and design changes here.

### How pages work
- `src/dc/*.dc.html` are the page sources exported from the canvas: a template with
  `{{holes}}`, `<sc-if>` / `<sc-for>`, a `<helmet>` (fonts + CSS) and a
  `class Component extends DCLogic` script (state, renderVals, lifecycle).
- `public/dc-lite.js` is a small runtime that renders those templates in the browser and
  re-renders on setState, patching only template-owned nodes/attributes.
- `src/components/DcPage.astro` + `src/lib/dc.ts` split a source into head/template/script.
- Routes: `/` (landing.dc.html) and `/work/{sync-async,evolve-spaces,competency-model,asset-tracking,mobile-app-consolidation}/`.
- Media lives in `public/media/<id>.<ext>` (ids from the canvas asset store).
- Edit copy/markup directly in `src/dc/*.dc.html`; links between pages use the routes above.
- Pre-rendering: at build, `src/lib/prerender.ts` runs the same runtime in jsdom and writes the
  first frame into `#dc-root` (marked `data-prerendered`), so search engines, link previews and
  no-JS readers get the real content. In the browser, `dcLite.mount` replaces it with the live
  render. Pages can pass `prerenderState` (the landing uses `{ loader: "off" }`).
- Share tags: `DcPage` writes title/description/Open Graph tags. Description defaults to the
  case-study lede and the share image to the first `.case-img`. `og:image` and canonical URLs
  are absolute because `site` is set to https://isabellamorehead.com in `astro.config.mjs`.

### Commands
`npm run build` · `npm run preview` (port 4321) · `npm run dev`

## Conventions
- Accessibility: every image has alt text (decorative = `alt=""`), visible focus states,
  semantic landmarks (`header`, `main`, `nav`, `footer`), WCAG AA contrast.
- Responsive: mobile-first CSS; follow the breakpoints already in each page's CSS.
- Copy: Bella's own voice; first person, friendly, concise. Don't invent metrics or outcomes.
  Leave a `TODO:` for Bella to fill in.

### CV download
- "Download CV" links the ready-made `public/Bella-Morehead-CV.pdf`. It was built from the Journey section by `downloadCv()` in `landing.dc.html`, which uses the fonts in `public/fonts/cv` and `public/media/cv-name.png`. After Journey changes, rebuild the PDF on the dev server, replace the file and bump `?v=` on the link.
