"use client";

import { startTransition, useCallback, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/action-state";
import { bubblePosition, type Box } from "@/lib/guide/bubble-position";
import type { TourStep } from "@/lib/guide/tours";

const SPOTLIGHT_PADDING_PX = 6;

/** The menu exists twice (sidebar and phone menu), so take the copy that is on screen. */
function findVisibleTarget(target: string): HTMLElement | null {
  const elements = document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`);
  return [...elements].find((element) => element.checkVisibility() && element.getBoundingClientRect().width > 0) ?? null;
}

function spotlightAround(element: HTMLElement): Box {
  const rect = element.getBoundingClientRect();
  return {
    top: rect.top - SPOTLIGHT_PADDING_PX,
    left: rect.left - SPOTLIGHT_PADDING_PX,
    width: rect.width + 2 * SPOTLIGHT_PADDING_PX,
    height: rect.height + 2 * SPOTLIGHT_PADDING_PX,
  };
}

interface Layout {
  spotlight: Box;
  bubble: { top: number; left: number };
}

/**
 * Walks the member through the page: dims everything except one element and explains it in a bubble.
 * A modal <dialog> keeps the focus inside and closes on Escape. Finishing and skipping both end it for good.
 */
export function TourOverlay({ steps, endAction }: { steps: readonly TourStep[]; endAction: () => Promise<ActionState> }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [visibleSteps, setVisibleSteps] = useState<readonly TourStep[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [layout, setLayout] = useState<Layout | null>(null);
  const step = visibleSteps[stepIndex];

  useEffect(() => {
    const frame = requestAnimationFrame(() => setVisibleSteps(steps.filter((candidate) => findVisibleTarget(candidate.target))));
    return () => cancelAnimationFrame(frame);
  }, [steps]);

  const updateLayout = useCallback(() => {
    const element = step && findVisibleTarget(step.target);
    if (!element || !bubbleRef.current) return;
    const spotlight = spotlightAround(element);
    const bubble = { width: bubbleRef.current.offsetWidth, height: bubbleRef.current.offsetHeight };
    setLayout({ spotlight, bubble: bubblePosition(spotlight, bubble, { width: window.innerWidth, height: window.innerHeight }) });
  }, [step]);

  useEffect(() => {
    if (!step) return;
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
    findVisibleTarget(step.target)?.scrollIntoView({ block: "nearest" });
    const frame = requestAnimationFrame(updateLayout);
    window.addEventListener("resize", updateLayout);
    window.addEventListener("scroll", updateLayout, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", updateLayout);
      window.removeEventListener("scroll", updateLayout, true);
    };
  }, [step, updateLayout]);

  if (!step) return null;

  const end = () => {
    dialogRef.current?.close();
    setVisibleSteps([]);
    startTransition(async () => { await endAction(); });
  };
  const isLastStep = stepIndex === visibleSteps.length - 1;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); end(); }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent p-0 backdrop:bg-transparent print:hidden"
    >
      {layout && (
        <div
          aria-hidden
          className="absolute rounded-xl shadow-[0_0_0_9999px_rgb(15_23_42/0.55)] ring-2 ring-teal-400 transition-all duration-200 motion-reduce:transition-none"
          style={layout.spotlight}
        />
      )}
      <div
        ref={bubbleRef}
        className="absolute w-80 max-w-[calc(100vw-28px)] rounded-xl bg-white p-4 text-slate-900 shadow-xl"
        style={layout?.bubble ?? { visibility: "hidden" }}
      >
        <div aria-live="polite">
          <p id={titleId} className="text-sm font-semibold">{step.title}</p>
          <p className="mt-1 text-sm text-slate-600">{step.body}</p>
        </div>
        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-500">{stepIndex + 1} od {visibleSteps.length}</span>
          <div className="flex gap-2">
            {!isLastStep && <Button variant="ghost" size="sm" onClick={end}>Preskoči</Button>}
            <Button size="sm" autoFocus onClick={isLastStep ? end : () => setStepIndex(stepIndex + 1)}>{isLastStep ? "Završi" : "Dalje"}</Button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
