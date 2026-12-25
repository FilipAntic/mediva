import type { WhatsAppConfig } from "./config";

/**
 * Thin adapter for the WhatsApp Cloud API (Meta Graph API): sends one approved template message.
 * `fetchImpl` is injected so tests never reach the network.
 */

/** Graph API version. Meta retires versions about two years after release: check before it expires. */
const GRAPH_API_VERSION = "v23.0";
const GRAPH_API_BASE_URL = "https://graph.facebook.com";
/** The template's language as approved in WhatsApp Manager. */
const TEMPLATE_LANGUAGE_CODE = "sr";
/** Position of the "Dodaj u kalendar" URL button in the approved template. */
const CALENDAR_BUTTON_INDEX = "0";
const DIGIT_RUN_PATTERN = /\d{6,}/g;

export interface TemplateMessage {
  /** International digits without "+", e.g. "381641234567". */
  toDigits: string;
  /** Values for {{1}}, {{2}}, … of the template body, in order. */
  parameters: readonly string[];
  /** The variable end of the template's URL button (the first button): "https://app.mediva.rs/podsetnik/{{1}}". */
  urlButtonSuffix: string;
}

export class WhatsAppSendError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
    this.name = "WhatsAppSendError";
  }
}

export async function sendTemplateMessage(
  config: WhatsAppConfig,
  message: TemplateMessage,
  fetchImpl: typeof fetch = fetch,
): Promise<{ messageId: string }> {
  const response = await fetchImpl(`${GRAPH_API_BASE_URL}/${GRAPH_API_VERSION}/${config.phoneNumberId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(templateRequestBody(config.templateName, message)),
  });
  const body = (await response.json().catch(() => null)) as GraphResponse | null;
  if (!response.ok) throw toSendError(response.status, body);
  const messageId = body?.messages?.[0]?.id;
  if (!messageId) throw new WhatsAppSendError("no_message_id", "WhatsApp accepted the request but returned no message id");
  return { messageId };
}

type GraphResponse = { messages?: { id?: string }[]; error?: { code?: number | string; message?: string } };

function templateRequestBody(templateName: string, message: TemplateMessage) {
  return {
    messaging_product: "whatsapp",
    to: message.toDigits,
    type: "template",
    template: {
      name: templateName,
      language: { code: TEMPLATE_LANGUAGE_CODE },
      components: [
        { type: "body", parameters: message.parameters.map((text) => ({ type: "text", text })) },
        { type: "button", sub_type: "url", index: CALENDAR_BUTTON_INDEX, parameters: [{ type: "text", text: message.urlButtonSuffix }] },
      ],
    },
  };
}

/** Meta's code and message, with any long digit run (a phone number) masked. */
function toSendError(httpStatus: number, body: GraphResponse | null): WhatsAppSendError {
  const code = String(body?.error?.code ?? `http_${httpStatus}`);
  const detail = (body?.error?.message ?? "no error details").replace(DIGIT_RUN_PATTERN, "…");
  return new WhatsAppSendError(code, `WhatsApp send failed (HTTP ${httpStatus}, code ${code}): ${detail}`);
}
