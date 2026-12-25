/**
 * Configuration for appointment reminders over the WhatsApp Cloud API (Meta). One Mediva number sends for every
 * clinic that has the `whatsapp_reminders` module. All three variables set: sending is on. None set: sending is off.
 * Some set or malformed: a configuration error, so a half-finished deployment fails loudly instead of silently
 * not reminding anyone.
 */
export const WHATSAPP_ENV_NAMES = ["WHATSAPP_ACCESS_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_TEMPLATE_NAME"] as const;

/** Meta's id of the sending number (digits), not the phone number itself. */
const PHONE_NUMBER_ID_PATTERN = /^\d+$/;
/** Meta template names: lowercase letters, digits and underscores. */
const TEMPLATE_NAME_PATTERN = /^[a-z0-9_]+$/;

/** process.env or a plain object in tests. */
type EnvSource = Readonly<Record<string, string | undefined>>;

export type WhatsAppConfig = {
  accessToken: string;
  phoneNumberId: string;
  templateName: string;
};

export class InvalidWhatsAppConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidWhatsAppConfigError";
  }
}

export function readWhatsAppConfig(source: EnvSource): WhatsAppConfig | null {
  const values = WHATSAPP_ENV_NAMES.map((name) => source[name]?.trim() ?? "");
  const missing = WHATSAPP_ENV_NAMES.filter((_, index) => !values[index]);
  if (missing.length === WHATSAPP_ENV_NAMES.length) return null;
  if (missing.length > 0) {
    throw new InvalidWhatsAppConfigError(`WhatsApp reminders are partly configured; missing ${missing.join(", ")}`);
  }
  const [accessToken, phoneNumberId, templateName] = values;
  if (!PHONE_NUMBER_ID_PATTERN.test(phoneNumberId)) {
    throw new InvalidWhatsAppConfigError("WHATSAPP_PHONE_NUMBER_ID must be Meta's numeric phone number id (not the phone number)");
  }
  if (!TEMPLATE_NAME_PATTERN.test(templateName)) {
    throw new InvalidWhatsAppConfigError("WHATSAPP_TEMPLATE_NAME must use lowercase letters, digits and underscores only");
  }
  return { accessToken, phoneNumberId, templateName };
}
