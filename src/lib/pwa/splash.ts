/**
 * iPhone launch screens ("apple-touch-startup-image"). iOS shows the PNG whose media query matches the device
 * exactly; with no match it shows a blank screen. The PNG and the HTML splash (#app-splash) use the same
 * background and the same logo size, centred on the whole screen, so nothing jumps when one replaces the other.
 */

/** Background of the launch screen, the HTML splash and the status bar area: the navy of the Mediva tile. */
export const SPLASH_BACKGROUND = "#153B53";
/** Logo edge in CSS pixels; the PNG draws it at this size times the device pixel ratio. */
export const SPLASH_LOGO_CSS_PX = 120;

export interface IphoneScreen {
  /** Portrait size in CSS pixels. */
  width: number;
  height: number;
  pixelRatio: number;
  models: string;
}

/** Every iPhone screen size Safari reports (portrait, CSS pixels). Newer models reuse these sizes. */
export const IPHONE_SCREENS: readonly IphoneScreen[] = [
  { width: 440, height: 956, pixelRatio: 3, models: "16 Pro Max" },
  { width: 402, height: 874, pixelRatio: 3, models: "16 Pro" },
  { width: 430, height: 932, pixelRatio: 3, models: "14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus" },
  { width: 393, height: 852, pixelRatio: 3, models: "14 Pro, 15, 15 Pro, 16" },
  { width: 428, height: 926, pixelRatio: 3, models: "12 Pro Max, 13 Pro Max, 14 Plus" },
  { width: 390, height: 844, pixelRatio: 3, models: "12, 12 Pro, 13, 13 Pro, 14" },
  { width: 375, height: 812, pixelRatio: 3, models: "X, XS, 11 Pro, 12 mini, 13 mini" },
  { width: 414, height: 896, pixelRatio: 3, models: "XS Max, 11 Pro Max" },
  { width: 414, height: 896, pixelRatio: 2, models: "XR, 11" },
  { width: 414, height: 736, pixelRatio: 3, models: "6 Plus, 7 Plus, 8 Plus" },
  { width: 375, height: 667, pixelRatio: 2, models: "6, 7, 8, SE (2. i 3.)" },
  { width: 320, height: 568, pixelRatio: 2, models: "SE (1.), 5, 5s" },
];

export interface StartupImage {
  /** Image size in device pixels, as used in the URL ("1179x2556"). */
  size: string;
  media: string;
}

/** One launch image per screen and orientation, with the exact media query iOS matches against. */
export function startupImages(screens: readonly IphoneScreen[] = IPHONE_SCREENS): StartupImage[] {
  return screens.flatMap((s) => (["portrait", "landscape"] as const).map((orientation) => {
    const [w, h] = orientation === "portrait" ? [s.width, s.height] : [s.height, s.width];
    return {
      size: `${w * s.pixelRatio}x${h * s.pixelRatio}`,
      media: `(device-width: ${s.width}px) and (device-height: ${s.height}px) and (-webkit-device-pixel-ratio: ${s.pixelRatio}) and (orientation: ${orientation})`,
    };
  }));
}

const MAX_EDGE_PX = 3000;

/** "1179x2556" → its pixel size and ratio, only for sizes this app publishes (anything else is a 404). */
export function parseStartupSize(value: string): { width: number; height: number; pixelRatio: number } | null {
  const match = /^(\d{3,4})x(\d{3,4})$/.exec(value);
  if (!match) return null;
  const [width, height] = [Number(match[1]), Number(match[2])];
  if (width > MAX_EDGE_PX || height > MAX_EDGE_PX) return null;
  const screen = IPHONE_SCREENS.find((s) => {
    const portrait = s.width * s.pixelRatio === width && s.height * s.pixelRatio === height;
    const landscape = s.height * s.pixelRatio === width && s.width * s.pixelRatio === height;
    return portrait || landscape;
  });
  return screen ? { width, height, pixelRatio: screen.pixelRatio } : null;
}
