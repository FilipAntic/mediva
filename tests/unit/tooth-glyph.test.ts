import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ToothGlyph, type ToothMark } from "@/components/dental/tooth";
import { FINDING_BY_CODE } from "@/lib/dental";

const render = (marks: ToothMark[]) => renderToStaticMarkup(createElement(ToothGlyph, { tooth: 35, marks }));

describe("tooth glyph", () => {
  it("draws a bridge with a connecting bar, so it is told apart from a crown", () => {
    expect(render([{ layer: "existing", surfaces: [], finding: "bridge" }])).toContain('data-marker="bridge"');
  });
  it("draws a crown as a ring without the bridge bar", () => {
    const crown = render([{ layer: "existing", surfaces: [], finding: "crown" }]);
    expect(crown).toContain("<circle");
    expect(crown).not.toContain('data-marker="bridge"');
  });
  it("draws a plain tooth with no prosthetic markers", () => {
    const plain = render([]);
    expect(plain).not.toContain("<circle");
    expect(plain).not.toContain('data-marker="bridge"');
  });
  it("draws a bridge pontic faded, with the bridge bar but without the abutment ring", () => {
    const pontic = render([{ layer: "existing", surfaces: [], finding: "bridge_pontic" }]);
    expect(pontic).toContain('data-marker="bridge"');
    expect(pontic).not.toContain("<circle");
    expect(pontic).toContain('opacity="0.35"');
  });
  it("draws complete and partial dentures as a faded tooth marked P", () => {
    for (const finding of ["denture_complete", "denture_partial"]) {
      const denture = render([{ layer: "existing", surfaces: [], finding }]);
      expect(denture).toContain('data-marker="denture"');
      expect(denture).toContain('opacity="0.35"');
    }
  });
});

describe("prosthetic findings catalog", () => {
  it("offers abutment, pontic and both dentures as existing work on the whole tooth", () => {
    for (const code of ["bridge", "bridge_pontic", "denture_complete", "denture_partial"]) {
      expect(FINDING_BY_CODE[code]).toMatchObject({ category: "existing", surfaces: false });
    }
    expect(FINDING_BY_CODE.bridge.label).toBe("Most – nosač");
    expect(FINDING_BY_CODE.bridge_pontic.label).toBe("Most – član");
  });
});
