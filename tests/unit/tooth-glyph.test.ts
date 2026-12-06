import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ToothGlyph, type ToothMark } from "@/components/dental/tooth";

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
});
