# AGENTS.md

This file provides guidance to coding agents when working with code in this repository.

## Project

**Volume Control** is a Manifest V3 extension for Chrome and Brave: it sets the volume of each tab from 0 % to 600 %. Vite +
TypeScript + Tailwind CSS 4, no framework, no runtime dependencies. All visible content is in Spanish.

## Commands

pnpm is the package manager (`pnpm-lock.yaml` is committed; npm/bun also work).

- `pnpm dev` — serves the popup as a normal page at localhost:5173 (layout only, there is no `chrome` API there)
- `pnpm build` — type-check + unpacked extension in `./dist` (load it from `chrome://extensions`)
- `pnpm lint` — Oxlint
- `pnpm format` / `pnpm format:check` — Prettier
- `pnpm test` — Vitest, node environment by default; DOM tests opt into jsdom with `// @vitest-environment jsdom`

CI: `.github/workflows/ci.yml` runs lint, format check, tests and build on PRs and `main`. Actions are pinned to a SHA.
No Dependabot: dependencies are updated by hand. `pnpm-workspace.yaml` sets `minimumReleaseAge: 1440` (no package
published less than a day ago).

Release: bump `version` in `public/manifest.json` (its only home, `package.json` has none), then push the tag
`v<version>`. `.github/workflows/release.yml` checks that both match and publishes the zip.

## Architecture

`popup.ts` sends every change to `background.ts`, which gets a stream of the tab with `chrome.tabCapture` and hands it to
`offscreen.ts`. There each tab goes through a gain and a limiter to the speakers. `volume.ts` has the messages.

- **The offscreen document holds the only state**. No document means that no tab is changed. The popup and the badge ask
  it with `getState()`, so there is nothing to keep in sync and no `storage` permission.
- **One job at a time**: `enqueue()` in `background.ts`. The slider sends many changes before the first capture is ready,
  and Chrome rejects a second capture of the same tab.
- **100 % releases the tab**: a captured tab cannot go full screen, so never keep one without need. The slider only
  releases it when dropped, because doing it while it goes past 100 cuts the sound.
- **Limiter**: ratio 1 leaves the sound as it is, so it is always connected. The Web Audio spec adds a makeup gain to
  every compressor; `MAKEUP` takes it away. Without it, 110 % would sound much louder than 110 %.
- **Badge**: Chrome clears it on every navigation, `tabs.onUpdated` shows it again.
- **Capture needs a click on the icon** in that same tab. `tabCapture` is enough, `activeTab` is not needed.
- **Page data is untrusted**: tab titles go in with `textContent`, never as HTML.
- **Popup tests** load the real `index.html`, so ids and markup are covered too.
- **Permissions**: `src/manifest.test.ts` enforces them.
- **CSP**: no inline scripts or styles, no `data:` URLs (hence `assetsInlineLimit: 0`) and no network.
- **Body font**: Chrome injects its own unlayered `body` font on extension pages, so ours is set outside `@layer`.
- **Icons**: PNG only, black rounded square like the other extensions. Chrome does not accept SVG or WebP.
- **Design tokens**: same system as `color-picker`, in `src/style.css`. Light/dark follows `prefers-color-scheme`. Use the
  tokens, not hardcoded colors.
- **After changing the audio, try a real tab**: unit tests mock Web Audio and cannot hear it.

## Conventions

- Conventional Commits, in English, lowercase, no body.
- Features go in a `feat/<slug>` branch with a pull request; everything else goes straight to `main`.
- Code, comments and docs in English.
