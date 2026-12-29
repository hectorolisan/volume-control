# Volume Control

Minimal Chrome and Brave extension to set the volume of each tab from 0 % to 600 %, or mute it, without distortion.

- **Manifest V3** — a popup, a tiny service worker and an offscreen document. No access to the pages, no tracking.
- **Web Audio** — the browser changes the volume and limits the peaks, so there is no audio library.
- **Vite** + **TypeScript** — build, no framework, no runtime dependencies.
- **Tailwind CSS 4** — design tokens, light/dark mode following the system.
- **Fontsource** — self-hosted fonts.
- **Vitest** — unit tests; **Oxlint** + **Prettier** — linting and formatting.
- **pnpm** — package manager.

![cover](./public/cover.webp)

## Usage

Click the icon of the extension on the tab you want to change:

- **Slider** — from 0 % to 600 %. Above 100 %, a limiter keeps the peaks from distorting.
- **Silenciar** — mute the tab, and click again to go back to the same volume.
- **Restablecer** — back to 100 %.
- **Otras pestañas con sonido** — every other tab that is playing, with its volume. Click one to jump to it.

The icon shows the volume of each changed tab. It lasts until the tab is closed, also when you go to another page.

### Known limits

- Chrome only lets an extension change a tab after you click its icon there, so the list cannot change other tabs.
- While the volume is changed, full screen videos only fill the tab. Press `F11` too, or go back to 100 %.
- It cannot change browser pages or the Chrome Web Store.

> Tested with Chrome 159 on Windows 11. Needs Chrome 116 or later.

### Permissions

| Permission   | Why                                                  |
| :----------- | :--------------------------------------------------- |
| `tabCapture` | Take the sound of the tab to change its volume       |
| `offscreen`  | Keep that sound playing after the popup closes       |
| `tabs`       | Show the titles of the tabs that are playing a sound |

The sound is never recorded and nothing leaves the browser.

## Installation

1. Download `volume-control-vX.Y.Z.zip` from the [latest release](https://github.com/hectorolisan/volume-control/releases/latest) and unzip it.
2. Open `chrome://extensions` (or `brave://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and select the unzipped folder.

## Project Structure

```
/
├── .github/workflows/
│   ├── ci.yml              # Lint, format, test and build
│   └── release.yml         # Zip + GitHub release on v* tags
├── public/
│   ├── cover.webp
│   ├── icons/              # Extension icons (PNG only)
│   └── manifest.json       # Extension manifest, holds the version
├── src/
│   ├── background.ts       # Captures and releases tabs, shows the badge
│   ├── main.ts             # Entry: fonts, styles and popup
│   ├── offscreen.ts        # Plays the captured tabs at their new volume
│   ├── popup.ts            # Slider, buttons and list of tabs
│   ├── style.css           # Tailwind + design tokens
│   └── volume.ts           # State of a tab and messages between the parts
├── index.html              # Popup markup and credits
├── offscreen.html          # Hidden page for offscreen.ts
├── AGENTS.md
├── LICENSE
├── package.json
└── vite.config.ts
```

Tests live next to each file as `*.test.ts`.

## Available Scripts

| Command             | Action                                                    |
| :------------------ | :-------------------------------------------------------- |
| `pnpm install`      | Install all dependencies                                  |
| `pnpm dev`          | Serve the popup as a page at `localhost:5173`             |
| `pnpm build`        | Type-check and build the unpacked extension into `./dist` |
| `pnpm lint`         | Run Oxlint                                                |
| `pnpm format`       | Format with Prettier                                      |
| `pnpm format:check` | Check formatting                                          |
| `pnpm test`         | Run Vitest                                                |

> You can also use `npm` or `bun` if you prefer.

---

Developed by Héctor Olivares Sánchez.
Inspired by [Volume Master](https://chromewebstore.google.com/detail/volume-master/jghecgabfgfdldnmbfkhmffcabddioke).
