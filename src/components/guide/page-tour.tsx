import { markGuideItemSeenAction } from "@/app/(app)/guide-actions";
import { idleState } from "@/lib/action-state";
import type { Tour } from "@/lib/guide/tours";
import type { TenantContext } from "@/server/auth/context";
import { isTourPending } from "@/server/services/tours";
import { TourOverlay } from "./tour-overlay";

/** Starts the tour of this page if the member has not seen it. Render inside <Suspense>, so the page does not wait. */
export async function PageTour({ ctx, tour }: { ctx: TenantContext; tour: Tour }) {
  if (!(await isTourPending(ctx, tour))) return null;
  return <TourOverlay steps={tour.steps} endAction={markGuideItemSeenAction.bind(null, tour.key, idleState)} />;
}
