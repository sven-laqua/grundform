# Grundform

Bauhaus-derived design tokens and rules for small tools built with coding agents, with light and dark themes.

**Site:** https://grundform.pages.dev — the living style guide, with `dist/` and `DESIGN.md` served alongside.

- **Guide:** `DESIGN.md` — the rules. Point Claude Code / any agent at this file (or reference it from your app's `CLAUDE.md`).
- **Source of truth:** `tokens/tokens.json` — W3C Design Tokens (DTCG) format.
- **Generated outputs:** `dist/` — run `node scripts/build.mjs` after editing tokens. No dependencies.
  - `tokens.css` — CSS custom properties; light by default, dark via `prefers-color-scheme` or `<html data-theme="dark">`; `.theme-light` / `.theme-dark` to scope a subtree. Includes the ramps (`--red-1` … `--purple-10`) and the chart colours (`--chart-1` … `--chart-5`), which follow the theme.
  - `theme.css` — Tailwind v4 `@theme` block (import after `tokens.css`).
  - `grundform.preset.cjs` — Tailwind v3 preset.
  - `echarts-theme.light.json`, `echarts-theme.dark.json` — register with `echarts.registerTheme('grundform', theme)`. They carry the chart order and the blue scale.
  - `tokens.flat.json` — flat key/value map for React Native, Flutter, or Swift/Kotlin codegen, with every reference resolved to a hex.
- **Living style guide:** `docs/index.html` — single-file page with a theme switch, a "View as" switch for colour blindness, component mock-ups and a files section. Live at https://grundform.pages.dev (see Hosting).

## Use in an app

Pin to a git tag. The Pages site is the *latest* view for browsing, not a production dependency.

**Single-file HTML / PWA — vendor it.** Copy `dist/tokens.css` into the app (inline or alongside) and note the tag in a comment. Do not `<link>` cross-origin: a service worker only caches same-origin files, so a linked stylesheet would leave the app unstyled offline.
```html
<link href="https://fonts.googleapis.com/css2?family=Jost:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>/* grundform v0.2.0 — dist/tokens.css, vendored */ ... </style>
```
Then `background: var(--surface); border: var(--stroke-rule) solid var(--rule); color: var(--ink);`

**Vite + Tailwind v4 — install from the tag.**
```bash
npm install github:sven-laqua/grundform#v0.2.0
```
```css
@import "tailwindcss";
@import "grundform/tokens.css";
@import "grundform/theme.css";
```
→ `bg-surface text-ink border-rule border-2 rounded-none text-body`. The guide is then at `node_modules/grundform/DESIGN.md` — point your app's `CLAUDE.md` at it.

**Tailwind v3:** `presets: [require('grundform/preset')]`.

**ECharts:** `echarts.registerTheme('grundform', (await import('grundform/echarts-theme.light.json')).default)`. A theme can't give each series its own marker, so set `symbol` per series: `circle`, `rect`, `none`, `diamond`, then a plus as a `path://` shape.

**Agents:** `DESIGN.md` is the contract. A global Claude Code skill (`~/.claude/skills/grundform/`) points at it for every project.

## Hosting

Cloudflare Pages, git-integrated: build command `npm run site`, output directory `_site`. Serves the style guide at `/`, generated files under `/dist/`, and `DESIGN.md` as a plain URL.

`docs/index.html` loads `../dist/tokens.css` and links `../tokens/tokens.json` and `../DESIGN.md`, so it also renders straight from a checkout; the assembler rewrites those paths for the site. Don't point GitHub Pages at `docs/` — `dist/` isn't beside it there.

## Editing
Change `tokens/tokens.json`, run `node scripts/build.mjs`, commit everything it changed. The build writes `dist/` and also regenerates the colour and files sections of `docs/index.html`, between their `generated:` markers. Never hand-edit `dist/` or those sections; their copy lives in `scripts/guide.mjs`.

- **Ramps** come from `scripts/ramps.mjs`: it takes the hue and chroma of the core colours (and the helpers' chosen hues) and writes `color.ramp` into `tokens.json`. Run it, then the build, after changing a core colour.
- **Checks:** `node scripts/check.mjs` prints the contrast of every step and how far apart the chart colours and scale classes stay for colour-blind readers, and reruns the helper search.
- If you change a colour or a rule, update `DESIGN.md` too: the guide is the contract, the tokens are the implementation.

## Changes

**v0.2.0** — Ramps: ten steps for each of red, blue, yellow, neutral, green and purple, with the same luminance per step across hues. Green and purple as chart helpers. A new chart order (blue, red, ink, green, purple) per theme as `viz.chart` and `--chart-1` to `--chart-5`; the ECharts themes now use it, so series colours change, and the dark theme no longer draws a black series on black. Sequential and diverging scales read from the ramps. Deprecated, kept for one version: core orange and cyan, `viz.categorical`, `viz.sequential-red`, `viz.sequential-blue`. The guide gains ramps, a hue circle, chart and scale examples, standards, a "View as" switch and a files section.

**v0.1.0** (2026-09-12) — First release.
