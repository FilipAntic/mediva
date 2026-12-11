/**
 * Sends e-mail through Resend's HTTP API (no SDK). Configured by RESEND_API_KEY and EMAIL_FROM; without a key
 * callers fall back to Supabase's own e-mails, so nothing breaks before Resend is set up.
 */
import type { EmailContent } from "./templates";

export const RESEND_ENDPOINT = "https://api.resend.com/emails";
export const DEFAULT_EMAIL_FROM = "Mediva <office@mediva.rs>";
const SEND_TIMEOUT_MS = 10_000;

export class EmailSendError extends Error {
  constructor(public readonly status: number | null, message: string) {
    super(message);
    this.name = "EmailSendError";
  }
}

export interface MailerConfig {
  apiKey: string | null;
  from: string;
  replyTo: string | null;
}

export interface Mailer {
  isConfigured(): boolean;
  send(to: string, content: EmailContent): Promise<void>;
}

export function mailerConfigFromEnv(source: Record<string, string | undefined> = process.env): MailerConfig {
  return {
    apiKey: source.RESEND_API_KEY?.trim() || null,
    from: source.EMAIL_FROM?.trim() || DEFAULT_EMAIL_FROM,
    replyTo: source.EMAIL_REPLY_TO?.trim() || null,
  };
}

export function createResendMailer(config: MailerConfig, fetchImpl: typeof fetch = fetch): Mailer {
  return {
    isConfigured: () => config.apiKey !== null,
    async send(to, content) {
      if (!config.apiKey) throw new EmailSendError(null, "e-mail is not configured (RESEND_API_KEY)");
      let response: Response;
      try {
        response = await fetchImpl(RESEND_ENDPOINT, {
          method: "POST",
          headers: { authorization: `Bearer ${config.apiKey}`, "content-type": "application/json" },
          body: JSON.stringify({
            from: config.from, to: [to], subject: content.subject, html: content.html, text: content.text,
            ...(config.replyTo ? { reply_to: config.replyTo } : {}),
            ...(content.attachments?.length
              ? { attachments: content.attachments.map((a) => ({ filename: a.filename, content: Buffer.from(a.content).toString("base64") })) }
              : {}),
          }),
          signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
        });
      } catch {
        throw new EmailSendError(null, "e-mail service unreachable");
      }
      if (!response.ok) throw new EmailSendError(response.status, `e-mail service rejected the message (HTTP ${response.status})`);
    },
  };
}
