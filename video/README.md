# MEDORA Instagram reel

A ~38 s vertical promo video (1080×1920, 30 fps, H.264 MP4, plus a 1:1 cover frame). The brief and
storyboard are in `spec.md`, section 9, item 0. Serbian captions, no voice; music is added in Instagram.

This is a separate package. The clinic app's and website's dependencies stay untouched.

## Requirements

- Node 20.19+ and pnpm
- `ffmpeg` (`brew install ffmpeg`)
- Both local apps running: the clinic app on `127.0.0.1:3100`, the website on `3200`, with the local demo
  data (`prisma/seed.ts` and `scripts/seed-site-demo.ts`). Only local, fictional demo data is used.

## Setup

```sh
cd video
pnpm install
```

## Capture

```sh
SEED_DEFAULT_PASSWORD=<local demo password> pnpm capture
```

Drives the installed Google Chrome (`channel: "chrome"`, no browser download), logs in as the Osmeh demo owner and
saves 17 screens plus `captures/manifest.json` (file, size, scale, boxes of key elements, the dictation transcript).
App screens are 720×1280 CSS px at 2×; the Osmeh site is 390×844 at 3× (shown in a phone mockup).

Each run has side effects on the **local** demo data only (it refuses non-local addresses):

- one real AI dictation: a `say -v Lana` clip is uploaded to an open visit of Marko Nikolić (paid ElevenLabs +
  Anthropic calls; the note is not saved);
- one appointment request on the Osmeh site (limit 5 per hour), which adds an in-app notification.

## Pipeline

1. **Capture:** see above.
2. **Compose:** `composition.html` (+ `src/composition.mjs`, `src/scenes.mjs`, `src/stage.mjs`) draws the reel at any
   time with `window.renderFrame(timeS)`, with no timers, so every frame is reproducible. Scene timing and captions
   live in `src/timeline.mjs` (the storyboard); camera moves in `src/camera.mjs`; RSD count-ups in `src/money.mjs`
   (integer para, amounts read from the captured screens).
3. **Render:** `pnpm render` (draft, 540×960, 15 fps → `frames/draft/`), `pnpm render final` (1080×1920, 30 fps →
   `frames/final/`), or `pnpm render draft --frames=0,45,90` for spot checks (`frames/draft-check/`). The page is served
   from `video/` on a loopback port.
4. **Encode:** `pnpm encode` (draft → `out/reel-draft.mp4`) or `pnpm encode final` (→ `out/reel.mp4`): H.264 High,
   yuv420p, `+faststart`, no audio track (music is added in Instagram).

Full draft: `pnpm render && pnpm encode` (about 30 s).

`captures/`, `frames/` and `out/` are generated and not committed.

## Checks

```sh
pnpm check
```
