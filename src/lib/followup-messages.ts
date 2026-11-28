/**
 * Patient message drafts for follow-up tasks. Deliberately contain NO clinical details
 * (no diagnoses, teeth or treatments) — only scheduling/administrative information.
 * Drafts are never sent automatically: staff copy them and log the contact.
 */
export type FollowUpKindValue =
  | "missed_appointment" | "cancelled_appointment" | "follow_up_due" | "incomplete_plan" | "recall_due" | "unpaid_balance" | "manual";

export interface DraftContext {
  firstName: string;
  clinicName: string;
  clinicPhone: string | null;
  /** e.g. date of the missed appointment or follow-up deadline, already formatted */
  date?: string | null;
  amount?: string | null;
}

export function buildMessageDraft(kind: FollowUpKindValue, c: DraftContext): string {
  const call = c.clinicPhone ? `Pozovite nas na ${c.clinicPhone}` : "Javite nam se";
  const hello = `Poštovani/a ${c.firstName},`;
  const sign = `Srdačan pozdrav,\n${c.clinicName}`;
  switch (kind) {
    case "missed_appointment":
      return `${hello}\nnismo se videli na zakazanom terminu${c.date ? ` ${c.date}` : ""}. ${call} da zakažemo novi termin u vreme koje vam odgovara.\n${sign}`;
    case "cancelled_appointment":
      return `${hello}\nvaš termin${c.date ? ` ${c.date}` : ""} je otkazan. ${call} kada želite da zakažemo novi termin.\n${sign}`;
    case "follow_up_due":
      return `${hello}\nvreme je za kontrolni pregled koji je preporučio vaš doktor${c.date ? ` (do ${c.date})` : ""}. ${call} da zakažemo termin.\n${sign}`;
    case "incomplete_plan":
      return `${hello}\npodsećamo vas da dogovoreni plan lečenja još nije završen. ${call} da zakažemo sledeću posetu.\n${sign}`;
    case "recall_due":
      return `${hello}\nprošlo je neko vreme od vašeg poslednjeg pregleda. Preporučujemo redovnu kontrolu — ${call.charAt(0).toLowerCase()}${call.slice(1)} da zakažemo termin.\n${sign}`;
    case "unpaid_balance":
      return `${hello}\nljubazno vas podsećamo na neizmireni iznos${c.amount ? ` od ${c.amount}` : ""} za usluge u našoj ordinaciji. ${call} za sva pitanja.\n${sign}`;
    default:
      return `${hello}\n${call}.\n${sign}`;
  }
}

/** Which patient consent a written message of this kind relies on. Phone calls need no messaging consent. */
export function requiredConsent(kind: FollowUpKindValue): "marketing" | "reminders" {
  return kind === "recall_due" ? "marketing" : "reminders";
}
