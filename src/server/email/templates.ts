import type { SignupVertical } from "@/lib/institution";

/**
 * Mediva transactional e-mails (Serbian). Pure: text and links in, { subject, html, text } out.
 * Table layout and inline styles, because e-mail clients ignore most CSS.
 */
export interface EmailContent {
  subject: string;
  html: string;
  text: string;
  /** Files sent with the message (e.g. a laboratory result PDF). */
  attachments?: { filename: string; content: Uint8Array }[];
}

export const BRAND = {
  name: "Mediva",
  color: "#0b6b5c",
  ink: "#0d1f24",
  muted: "#4a5d61",
  contact: "office@mediva.rs",
} as const;

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

interface LayoutInput {
  preheader: string;
  heading: string;
  paragraphs: string[];
  button: { label: string; url: string };
  footnote: string;
}

function layout(input: LayoutInput): string {
  const url = escapeHtml(input.button.url);
  const paragraphs = input.paragraphs
    .map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:${BRAND.ink}">${escapeHtml(p)}</p>`)
    .join("");
  return `<!doctype html>
<html lang="sr-Latn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(input.heading)}</title></head>
<body style="margin:0;padding:0;background:#f2f6f5;font-family:Arial,Helvetica,sans-serif">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(input.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f6f5;padding:32px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:${BRAND.color};padding:22px 32px;color:#ffffff;font-size:22px;font-weight:bold;letter-spacing:0.02em">${BRAND.name}</td></tr>
<tr><td style="padding:32px">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.3;color:${BRAND.ink}">${escapeHtml(input.heading)}</h1>
${paragraphs}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="border-radius:999px;background:${BRAND.color}">
<a href="${url}" style="display:inline-block;padding:14px 28px;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none;border-radius:999px">${escapeHtml(input.button.label)}</a>
</td></tr></table>
<p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:${BRAND.muted}">Ako dugme ne radi, otvorite ovaj link:</p>
<p style="margin:0 0 24px;font-size:13px;line-height:1.5;word-break:break-all"><a href="${url}" style="color:${BRAND.color}">${url}</a></p>
<p style="margin:0;font-size:13px;line-height:1.5;color:${BRAND.muted}">${escapeHtml(input.footnote)}</p>
</td></tr>
<tr><td style="padding:18px 32px;background:#f7faf9;font-size:12px;line-height:1.5;color:${BRAND.muted}">${BRAND.name} · softver za ordinacije i laboratorije · <a href="mailto:${BRAND.contact}" style="color:${BRAND.muted}">${BRAND.contact}</a></td></tr>
</table>
</td></tr></table>
</body></html>`;
}

function plainText(heading: string, paragraphs: string[], linkLabel: string, url: string, footnote: string): string {
  return [heading, "", ...paragraphs, "", `${linkLabel}: ${url}`, "", footnote, "", `${BRAND.name} · ${BRAND.contact}`].join("\n");
}

export type InviteKind = "staff" | "signup";

/** Invitation to set a password: a new clinic member (owner or staff) or a self-registration. */
export function inviteEmail(input: { kind: InviteKind; url: string; fullName?: string | null }): EmailContent {
  const greeting = input.fullName ? `Zdravo, ${input.fullName}!` : "Zdravo!";
  const isSignup = input.kind === "signup";
  const subject = isSignup ? "Potvrdite e-mail za Mediva" : "Poziv u Mediva";
  const heading = isSignup ? "Potvrdite e-mail i postavite lozinku" : "Pozvani ste u Mediva";
  const paragraphs = isSignup
    ? [greeting, "Hvala što ste se registrovali. Potvrdite e-mail adresu i izaberite lozinku, zatim unesite osnovne podatke o svojoj ustanovi."]
    : [greeting, "Pozvani ste da se pridružite ordinaciji u aplikaciji Mediva. Kliknite na dugme i izaberite svoju lozinku. Posle toga se prijavljujete svojom e-mail adresom i tom lozinkom."];
  const footnote = isSignup
    ? "Ako se niste registrovali, zanemarite ovu poruku. Nalog neće biti aktiviran."
    : "Link važi ograničeno vreme. Ako je istekao, na stranici za prijavu izaberite „Zaboravljena lozinka“.";
  const button = { label: isSignup ? "Potvrdite i postavite lozinku" : "Postavite lozinku", url: input.url };
  return {
    subject,
    html: layout({ preheader: paragraphs[1], heading, paragraphs, button, footnote }),
    text: plainText(heading, paragraphs, button.label, input.url, footnote),
  };
}

/**
 * A visitor asked for an appointment on the clinic's website. Deliberately without the visitor's name or phone:
 * those stay in the app, the e-mail only says that a request is waiting.
 */
export function siteRequestEmail(input: { clinicName: string; url: string }): EmailContent {
  const heading = "Novi zahtev za termin sa sajta";
  const paragraphs = [
    `Pacijent je preko sajta ordinacije ${input.clinicName} zatražio termin.`,
    "Ime i broj telefona su u Medivi. Pozovite pacijenta i dogovorite termin.",
  ];
  const footnote = "Ovaj mejl dobijaju vlasnik i recepcija ordinacije. Podaci pacijenta nisu u mejlu, nalaze se samo u Medivi.";
  const button = { label: "Otvorite zahteve", url: input.url };
  return {
    subject: heading,
    html: layout({ preheader: paragraphs[0], heading, paragraphs, button, footnote }),
    text: plainText(heading, paragraphs, button.label, input.url, footnote),
  };
}

/** For Mediva's platform admins: an institution registered itself through the website. No patient data. */
export function newClinicRegisteredEmail(input: { vertical: SignupVertical; clinicName: string; ownerName: string; ownerEmail: string; city: string | null; url: string }): EmailContent {
  const heading = input.vertical === "laboratory" ? "Nova laboratorija se registrovala" : "Nova ordinacija se registrovala";
  const paragraphs = [
    `${input.clinicName}${input.city ? ` (${input.city})` : ""} je napravila nalog preko sajta, na paketu Free.`,
    `Vlasnik: ${input.ownerName}, ${input.ownerEmail}.`,
  ];
  const footnote = "Ovaj mejl dobijaju administratori platforme Mediva.";
  const button = { label: "Otvorite na platformi", url: input.url };
  return {
    subject: `${heading}: ${input.clinicName}`,
    html: layout({ preheader: paragraphs[0], heading, paragraphs, button, footnote }),
    text: plainText(heading, paragraphs, button.label, input.url, footnote),
  };
}

export function passwordResetEmail(input: { url: string }): EmailContent {
  const heading = "Postavljanje nove lozinke";
  const paragraphs = ["Primili smo zahtev za novu lozinku za vaš Mediva nalog.", "Kliknite na dugme i izaberite novu lozinku."];
  const footnote = "Ako niste tražili novu lozinku, zanemarite ovu poruku. Vaša lozinka ostaje ista.";
  const button = { label: "Postavite novu lozinku", url: input.url };
  return {
    subject: "Mediva: postavljanje nove lozinke",
    html: layout({ preheader: paragraphs[0], heading, paragraphs, button, footnote }),
    text: plainText(heading, paragraphs, button.label, input.url, footnote),
  };
}
