"use client";

import dynamic from "next/dynamic";

/** The demo bundle is loaded only on the demo page and only in the browser. */
export const DemoLoader = dynamic(() => import("./demo-app"), {
  ssr: false,
  loading: () => <div aria-busy="true" className="min-h-[40rem] animate-pulse rounded-panel border border-line bg-canvas" />,
});
