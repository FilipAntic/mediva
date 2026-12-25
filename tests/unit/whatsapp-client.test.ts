import { describe, expect, it } from "vitest";
import { sendTemplateMessage, WhatsAppSendError } from "@/server/whatsapp/client";
import type { WhatsAppConfig } from "@/server/whatsapp/config";

const config: WhatsAppConfig = { accessToken: "secret-token", phoneNumberId: "123456789", templateName: "podsetnik_termin" };
const message = { toDigits: "381641234567", parameters: ["Ordinacija Osmeh", "subota, 26. decembar 2026.", "10:30"], urlButtonSuffix: "abcDEF0123456789_-xyzQ" };

type Call = { url: string; init: RequestInit };

function fakeFetch(status: number, body: unknown, calls: Call[] = []): typeof fetch {
  return (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  }) as unknown as typeof fetch;
}

describe("sending a WhatsApp template message", () => {
  it("posts the approved template with the parameters in order, the calendar link code, and returns Meta's message id", async () => {
    const calls: Call[] = [];

    const result = await sendTemplateMessage(config, message, fakeFetch(200, { messages: [{ id: "wamid.ABC" }] }, calls));

    expect(result).toEqual({ messageId: "wamid.ABC" });
    expect(calls[0].url).toMatch(/^https:\/\/graph\.facebook\.com\/v\d+\.\d+\/123456789\/messages$/);
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe("Bearer secret-token");
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      messaging_product: "whatsapp",
      to: "381641234567",
      type: "template",
      template: {
        name: "podsetnik_termin",
        language: { code: "sr" },
        components: [{
          type: "body",
          parameters: [
            { type: "text", text: "Ordinacija Osmeh" },
            { type: "text", text: "subota, 26. decembar 2026." },
            { type: "text", text: "10:30" },
          ],
        }, {
          type: "button",
          sub_type: "url",
          index: "0",
          parameters: [{ type: "text", text: "abcDEF0123456789_-xyzQ" }],
        }],
      },
    });
  });

  it("turns Meta's error into a send error with Meta's code", async () => {
    const send = sendTemplateMessage(config, message, fakeFetch(400, { error: { code: 131026, message: "Message undeliverable" } }));

    await expect(send).rejects.toBeInstanceOf(WhatsAppSendError);
    await expect(send).rejects.toMatchObject({ code: "131026", message: expect.stringContaining("Message undeliverable") });
  });

  it("never puts the patient's number or the token in the error", async () => {
    const error = await sendTemplateMessage(config, message, fakeFetch(500, { error: { code: 1, message: "to 381641234567 failed" } }))
      .then(() => new Error("expected the send to fail"), (caught: unknown) => caught as Error);

    expect(error.message).not.toContain("381641234567");
    expect(error.message).not.toContain("secret-token");
  });

  it("fails when Meta answers without a message id", async () => {
    await expect(sendTemplateMessage(config, message, fakeFetch(200, { messages: [] }))).rejects.toBeInstanceOf(WhatsAppSendError);
  });
});
