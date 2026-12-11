"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getActionContext } from "@/server/auth/session";
import { formToObject, toActionError } from "@/server/action";
import { addLabAnalyses, updateLabProtocolDetails, cancelLabAnalysis, cancelLabProtocol, createLabProtocol } from "@/server/services/lab/protocols";
import { markLabAnalysisDone, reopenLabAnalysis, saveLabResult } from "@/server/services/lab/results";
import {
  addLabAntibiotic, addLabComment, addLabOrganism, saveLabTestType, setLabCatalogItemActive,
} from "@/server/services/lab/catalog";
import { recordPayment } from "@/server/services/finance";
import { emailLabResult } from "@/server/services/lab/result";
import { saveLabResultFooter } from "@/server/services/lab/catalog";
import { createResendMailer, mailerConfigFromEnv } from "@/server/email/mailer";
import { sitePhotoStorage } from "@/server/storage/supabase-storage";
import type { ActionState } from "@/lib/action-state";

const protocolPath = (id: string) => `/lab/${id}`;

/** Runs a service call for a protocol page and refreshes it. */
async function onProtocol(protocolId: string, run: () => Promise<unknown>, message: string): Promise<ActionState> {
  try {
    await run();
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath(protocolPath(protocolId));
  return { status: "success", message };
}

export async function createLabProtocolAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let id: string;
  try {
    const ctx = await getActionContext();
    id = (await createLabProtocol(ctx, formToObject(fd))).id;
  } catch (e) {
    return toActionError(e);
  }
  redirect(`${protocolPath(id)}?created=1`);
}

export async function updateLabProtocolDetailsAction(protocolId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return onProtocol(protocolId, async () => updateLabProtocolDetails(await getActionContext(), protocolId, formToObject(fd)), "Podaci protokola su sačuvani.");
}

export async function addLabAnalysesAction(protocolId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return onProtocol(protocolId, async () => addLabAnalyses(await getActionContext(), protocolId, formToObject(fd)), "Analize su dodate.");
}

export async function cancelLabAnalysisAction(protocolId: string, analysisId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return onProtocol(protocolId, async () => cancelLabAnalysis(await getActionContext(), analysisId, formToObject(fd)), "Analiza je uklonjena.");
}

export async function cancelLabProtocolAction(protocolId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return onProtocol(protocolId, async () => cancelLabProtocol(await getActionContext(), protocolId, formToObject(fd)), "Protokol je storniran.");
}

/**
 * The result form sends its nested data (isolates, antibiogram) as one JSON field; the service validates it.
 * "Sačuvaj i završi" (intent=finish) also marks the analysis done.
 */
export async function saveLabResultAction(protocolId: string, analysisId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const finish = fd.get("intent") === "finish";
  return onProtocol(protocolId, async () => {
    const payload = fd.get("payload");
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(typeof payload === "string" ? payload : "null");
    } catch {
      parsed = null;
    }
    const ctx = await getActionContext();
    await saveLabResult(ctx, analysisId, parsed);
    if (finish) await markLabAnalysisDone(ctx, analysisId);
  }, finish ? "Rezultat je sačuvan i analiza je završena." : "Rezultat je sačuvan.");
}

export async function reopenLabAnalysisAction(protocolId: string, analysisId: string): Promise<ActionState> {
  return onProtocol(protocolId, async () => reopenLabAnalysis(await getActionContext(), analysisId), "Analiza je vraćena u rad.");
}

export async function recordLabPaymentAction(protocolId: string, patientId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return onProtocol(protocolId, async () => recordPayment(await getActionContext(), patientId, { ...formToObject(fd), labProtocolId: protocolId }), "Uplata je evidentirana.");
}

export async function emailLabResultAction(protocolId: string): Promise<ActionState> {
  return onProtocol(protocolId, async () => emailLabResult(await getActionContext(), protocolId, {
    mailer: createResendMailer(mailerConfigFromEnv()), storage: sitePhotoStorage,
  }), "Nalaz je poslat pacijentu e-mailom.");
}

// ── Catalogs ─────────────────────────────────────────────────────────────────

async function onCatalog(run: () => Promise<unknown>, message: string): Promise<ActionState> {
  try {
    await run();
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath("/lab/catalog");
  return { status: "success", message };
}

export async function saveLabTestTypeAction(id: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return onCatalog(async () => saveLabTestType(await getActionContext(), id, formToObject(fd)), "Analiza je sačuvana.");
}

export async function addLabOrganismAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return onCatalog(async () => addLabOrganism(await getActionContext(), formToObject(fd)), "Bakterija je dodata.");
}

export async function addLabAntibioticAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return onCatalog(async () => addLabAntibiotic(await getActionContext(), formToObject(fd)), "Antibiotik je dodat.");
}

export async function addLabCommentAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return onCatalog(async () => addLabComment(await getActionContext(), formToObject(fd)), "Komentar je dodat.");
}

export async function saveLabResultFooterAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return onCatalog(async () => saveLabResultFooter(await getActionContext(), formToObject(fd)), "Tekst nalaza je sačuvan.");
}

export async function setLabCatalogItemActiveAction(id: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return onCatalog(async () => setLabCatalogItemActive(await getActionContext(), id, formToObject(fd)), "Sačuvano.");
}
