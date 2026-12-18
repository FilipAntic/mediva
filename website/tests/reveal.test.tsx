import { act, cleanup, waitFor } from "@testing-library/react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MotionProvider } from "@/components/motion/motion-provider";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";

const page = (
  <MotionProvider>
    <Reveal><p>Uvod</p></Reveal>
    <Stagger as="ul"><StaggerItem as="li">Kartica</StaggerItem></Stagger>
  </MotionProvider>
);

/** The visitor's "reduce motion" setting, which the server cannot know. */
let prefersReducedMotion = false;
const changeListeners = new Set<() => void>();
function setReducedMotion(isReduced: boolean) {
  prefersReducedMotion = isReduced;
  changeListeners.forEach((listener) => listener());
}

/** Reports every observed element as scrolled into view. */
class EverythingInView {
  constructor(private readonly onChange: IntersectionObserverCallback) {}
  observe(target: Element) {
    queueMicrotask(() => this.onChange([{ target, isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver));
  }
  unobserve() {}
  disconnect() {}
}

describe("content that appears on scroll", () => {
  let root: Root | null = null;
  let container: HTMLElement;

  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", EverythingInView);
    vi.stubGlobal("matchMedia", () => ({
      get matches() { return prefersReducedMotion; },
      addEventListener: (_type: string, listener: () => void) => changeListeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => changeListeners.delete(listener),
    }));
    container = document.body.appendChild(document.createElement("div"));
  });

  afterEach(() => {
    act(() => root?.unmount());
    container.remove();
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each([["reduced motion", true], ["normal motion", false]])("becomes visible after the server's page loads with %s", async (_name, isReduced) => {
    setReducedMotion(false);
    container.innerHTML = renderToString(page);
    setReducedMotion(isReduced);

    await act(async () => { root = hydrateRoot(container, page, { onRecoverableError: () => {} }); });

    await waitFor(() => {
      expect(container.querySelector("li")).toHaveStyle({ opacity: "1" });
      expect(container.querySelector("p")!.parentElement).toHaveStyle({ opacity: "1" });
    }, { timeout: 3000 });
  });
});
