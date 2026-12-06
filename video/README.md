# Mediva Instagram reel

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
SEED_DEFAULT_PASSWORD=<local demo password> pnpm capture --only=karton,plan   # just these groups
```

Groups: `home`, `dictation`, `karton`, `odontogram`, `plan`, `calendar`, `followUp`, `finance`, `site`. A partial run
merges into the existing `captures/manifest.json`; app screens are saved before the site group runs.

Drives the installed Google Chrome (`channel: "chrome"`, no browser download), logs in as the Osmeh demo owner and
saves 18 screens plus `captures/manifest.json` (file, size, scale, boxes of key elements, texts such as the
dictation transcript, the AI-filled note values and the RSD amounts). App screens are 720×1280 CSS px at 3×
(2160×3840 PNGs, so crops of single elements stay sharp); the Osmeh site is 390×844 at 3×.

Only two groups change the **local** demo data (the capture refuses non-local addresses):

- `dictation`: one real AI dictation: a `say -v Lana` clip is uploaded to an open visit of Marko Nikolić (paid ElevenLabs +
  Anthropic calls; the note is not saved);
- `site`: one appointment request on the Osmeh site, which adds an in-app notification. The site accepts 5 requests per
  hour per visitor; when it refuses, capture the site group again later.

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

## Website hero loop

A 15 s, 1920×1080 loop for the website's first screen (no captions; the page has its own headline): week and
day calendar, the chart with the odontogram, the AI dictation card, then the clinic site on a phone with a request
notification, and back. Built from desktop screens of the local demo (1600×1000 at 2×) in `captures/hero/`.

```sh
pnpm hero:check   # five key moments → frames/hero-check/
pnpm hero         # all 450 frames → out/hero-loop.mp4 (H.264, CRF 16) + out/hero-poster.png
```

Timing lives in `src/hero-timeline.mjs` (pure; the last frame equals the first so the loop has no jump), the layout
in `hero.html`.

## "Jedan pacijent, jedan dan" (product video)

A ~52 s, 1920×1080 video that shows real work in the app, with a cursor, camera moves, a clock and Serbian captions:
a request on the Osmeh site at night, reception books it in the morning, the dentist opens the chart (allergy), charts
two teeth, dictates the note (a real dictation run), adds a plan item, checks the balance, then follow-up and the end card.

```sh
pnpm story:record                    # really does every step in the LOCAL demo (logins from ../.env.local)
node story/record-story.mjs --only=reception   # re-record one scene, keep the others
node story/record-story.mjs --from=plan        # re-record from a scene to the end
pnpm story:check                     # ten moments → frames/story-check/
pnpm story                           # → out/mediva-jedan-dan.mp4
```

Recording changes the local demo data (a site request, an appointment, two chart entries, a dictation, a plan item);
`dictation` makes one paid ElevenLabs + Anthropic call. Timing: `src/story-timeline.mjs`; layout: `story.html`.
