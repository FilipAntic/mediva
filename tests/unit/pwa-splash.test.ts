import { describe, expect, it } from "vitest";
import { IPHONE_SCREENS, parseStartupSize, startupImages } from "@/lib/pwa/splash";

describe("iPhone launch screens", () => {
  it("has a portrait and a landscape image for every screen", () => {
    expect(startupImages()).toHaveLength(IPHONE_SCREENS.length * 2);
  });

  it("matches the iPhone 15 exactly (CSS size, pixel ratio, orientation)", () => {
    const iphone15 = startupImages().find((i) => i.size === "1179x2556");

    expect(iphone15?.media).toBe("(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)");
  });

  it("gives landscape images the wide size", () => {
    expect(startupImages().some((i) => i.size === "2556x1179" && i.media.endsWith("(orientation: landscape)"))).toBe(true);
  });

  it("every published size can be generated, and nothing else", () => {
    for (const image of startupImages()) expect(parseStartupSize(image.size)).not.toBeNull();
    expect(parseStartupSize("1179x2556")).toEqual({ width: 1179, height: 2556, pixelRatio: 3 });
    expect(parseStartupSize("1000x1000")).toBeNull();
    expect(parseStartupSize("99999x2")).toBeNull();
    expect(parseStartupSize("../etc")).toBeNull();
  });

  it("the XR and the 11 Pro Max share a CSS size but get different images", () => {
    const sizes = startupImages().filter((i) => i.media.includes("device-width: 414px) and (device-height: 896px)")).map((i) => i.size);

    expect(sizes).toEqual(["1242x2688", "2688x1242", "828x1792", "1792x828"]);
  });
});
