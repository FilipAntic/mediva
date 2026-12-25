import { describe, expect, it } from "vitest";
import { InvalidWhatsAppConfigError, readWhatsAppConfig } from "@/server/whatsapp/config";

const complete = {
  WHATSAPP_ACCESS_TOKEN: "EAAG-secret-token-value",
  WHATSAPP_PHONE_NUMBER_ID: "123456789012345",
  WHATSAPP_TEMPLATE_NAME: "podsetnik_termin",
};

describe("WhatsApp reminders configuration", () => {
  it("returns the configuration when all three variables are valid", () => {
    expect(readWhatsAppConfig(complete)).toEqual({
      accessToken: complete.WHATSAPP_ACCESS_TOKEN,
      phoneNumberId: "123456789012345",
      templateName: "podsetnik_termin",
    });
  });

  it("returns null (sending off) when none of the variables is set", () => {
    expect(readWhatsAppConfig({})).toBeNull();
    expect(readWhatsAppConfig({ WHATSAPP_ACCESS_TOKEN: " ", WHATSAPP_PHONE_NUMBER_ID: "", WHATSAPP_TEMPLATE_NAME: undefined })).toBeNull();
  });

  it("fails and names the missing variable when only some are set", () => {
    const partial = { ...complete, WHATSAPP_TEMPLATE_NAME: undefined };

    expect(() => readWhatsAppConfig(partial)).toThrow(InvalidWhatsAppConfigError);
    expect(() => readWhatsAppConfig(partial)).toThrow(/WHATSAPP_TEMPLATE_NAME/);
  });

  it("rejects a phone number id that is not Meta's numeric id", () => {
    expect(() => readWhatsAppConfig({ ...complete, WHATSAPP_PHONE_NUMBER_ID: "+381 64 123 4567" })).toThrow(/WHATSAPP_PHONE_NUMBER_ID/);
  });

  it("rejects a template name Meta would not accept", () => {
    expect(() => readWhatsAppConfig({ ...complete, WHATSAPP_TEMPLATE_NAME: "Podsetnik termin" })).toThrow(/WHATSAPP_TEMPLATE_NAME/);
  });

  it("never puts the access token in the error message", () => {
    let message = "";
    try {
      readWhatsAppConfig({ ...complete, WHATSAPP_PHONE_NUMBER_ID: "abc" });
    } catch (error) {
      message = (error as Error).message;
    }

    expect(message).not.toContain(complete.WHATSAPP_ACCESS_TOKEN);
  });
});
