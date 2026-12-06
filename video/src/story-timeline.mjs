// @ts-check
/**
 * "One patient, one day" video: turns the recorded steps (captures/story-run/steps.json) into a timeline the
 * composition draws at any time t. Pure: no DOM, no I/O.
 */

export const STORY_WIDTH = 1920;
export const STORY_HEIGHT = 1080;
export const STORY_FPS = 30;
/** Fade between scenes, and the closing card. */
export const SCENE_FADE_S = 0.5;
export const END_CARD_S = 4;
/** How long the cursor and the camera take to reach a new target. */
const MOVE_S = 0.45;
const CAMERA_S = 0.7;
/** Zoom while working in a form, and on a highlighted detail. */
const WORK_ZOOM = 1.45;
const DETAIL_ZOOM = 1.55;
/** Zoomed views keep this share of the screen around their focus, so a target near an edge still shows its context. */
const EDGE_MARGIN = 0.3;

/** Clock and caption of each scene, in story order. */
export const SCENES = Object.freeze({
  site: { clock: null, caption: "Pacijent zakazuje dok vi spavate.", night: true },
  reception: { clock: "08:02", caption: "Ujutru zahtev čeka u Medivi. Recepcija zakazuje." },
  chart: { clock: "09:30", caption: "Alergije su uvek na vrhu kartona." },
  odontogram: { clock: "09:34", caption: "Klik na zub, nalaz, površine. Gotovo." },
  dictation: { clock: "09:41", caption: "Vi pričate. Mediva piše." },
  plan: { clock: "09:48", caption: "Plan terapije sa cenom iz cenovnika." },
  payment: { clock: "09:52", caption: "Saldo pacijenta na jednom mestu." },
  followup: { clock: "+ 6 meseci", caption: "Ko treba na kontrolu, Mediva zna." },
});

/** @param {number} x 0..1 */
export function easeInOut(x) {
  const c = Math.min(1, Math.max(0, x));
  return c < 0.5 ? 4 * c * c * c : 1 - (-2 * c + 2) ** 3 / 2;
}

/**
 * @typedef {{ file: string, scene: keyof typeof SCENES, device?: string, cursor?: {x:number,y:number}, click?: boolean,
 *   hold: number, cameraOn?: {x:number,y:number}, overlay?: string, clockOverride?: string, result?: boolean }} Step
 * @typedef {{ step: Step, start: number, end: number, cursorFrom: {x:number,y:number}|null, cameraFrom: Camera, camera: Camera, sceneStart: number }} Segment
 * @typedef {{ x: number, y: number, s: number }} Camera focus in CSS px of the recorded viewport, zoom
 */

/**
 * Where the camera looks for a step: a highlighted detail, the cursor while working, or the whole screen.
 * @param {Step} step @param {{width:number,height:number}} viewport
 * @returns {Camera}
 */
export function cameraFor(step, viewport) {
  const whole = { x: viewport.width / 2, y: viewport.height / 2, s: 1 };
  if (step.device === "phone" || step.result) return whole;
  const clamp = (/** @type {{x:number,y:number}} */ p, /** @type {number} */ s) => ({
    x: Math.min(viewport.width * (1 - EDGE_MARGIN), Math.max(viewport.width * EDGE_MARGIN, p.x)),
    y: Math.min(viewport.height * (1 - EDGE_MARGIN), Math.max(viewport.height * EDGE_MARGIN, p.y)),
    s,
  });
  if (step.cameraOn) return clamp(step.cameraOn, DETAIL_ZOOM);
  if (step.cursor) return clamp(step.cursor, WORK_ZOOM);
  return whole;
}

/**
 * Lays the steps out in time: each step holds for its own duration; a new scene starts after a fade.
 * @param {Step[]} steps
 * @param {{width:number,height:number}} viewport
 * @returns {{ segments: Segment[], duration: number }}
 */
export function buildTimeline(steps, viewport) {
  /** @type {Segment[]} */
  const segments = [];
  let t = 0;
  /** @type {Segment | null} */
  let previous = null;
  let sceneStart = 0;
  for (const step of steps) {
    const sameScene = previous !== null && previous.step.scene === step.scene;
    if (previous && !sameScene) t += SCENE_FADE_S;
    if (!sameScene) sceneStart = t;
    const camera = cameraFor(step, viewport);
    const segment = {
      step, start: t, end: t + step.hold, sceneStart,
      cursorFrom: sameScene && previous?.step.cursor ? previous.step.cursor : null,
      cameraFrom: sameScene && previous ? previous.camera : camera,
      camera,
    };
    segments.push(segment);
    t = segment.end;
    previous = segment;
  }
  return { segments, duration: t + SCENE_FADE_S + END_CARD_S };
}

/**
 * What to draw at time t.
 * @param {{ segments: Segment[], duration: number }} timeline
 * @param {number} t
 */
export function storyFrame(timeline, t) {
  const { segments, duration } = timeline;
  const last = segments[segments.length - 1];
  if (t >= last.end) {
    const k = easeInOut((t - last.end) / SCENE_FADE_S);
    return { endCard: k, segment: last, sceneOpacity: 1 - k, cursor: null, camera: last.camera, click: 0, duration };
  }
  const segment = segments.find((s) => t < s.end) ?? last;
  const local = t - segment.start;
  const { step } = segment;
  const move = easeInOut(local / Math.min(MOVE_S, step.hold * 0.7));
  const cursor = step.cursor
    ? segment.cursorFrom
      ? { x: segment.cursorFrom.x + (step.cursor.x - segment.cursorFrom.x) * move, y: segment.cursorFrom.y + (step.cursor.y - segment.cursorFrom.y) * move }
      : step.cursor
    : null;
  const c = easeInOut(local / CAMERA_S);
  const camera = {
    x: segment.cameraFrom.x + (segment.camera.x - segment.cameraFrom.x) * c,
    y: segment.cameraFrom.y + (segment.camera.y - segment.cameraFrom.y) * c,
    s: segment.cameraFrom.s + (segment.camera.s - segment.cameraFrom.s) * c,
  };
  const click = step.click ? Math.max(0, 1 - (step.hold - local) / 0.25) : 0;
  const sceneIn = Math.min(1, (t - segment.sceneStart + SCENE_FADE_S) / SCENE_FADE_S);
  return { endCard: 0, segment, sceneOpacity: segment.sceneStart === 0 ? 1 : easeInOut(sceneIn), cursor, camera, click, duration };
}
