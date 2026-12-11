import { describe, expect, it } from "vitest";
import { inviteEmail, passwordResetEmail, siteRequestEmail } from "@/server/email/templates";
import { confirmLink, nextPathFrom } from "@/server/email/links";
import { createResendMailer, DEFAULT_EMAIL_FROM, EmailSendError, mailerConfigFromEnv, RESEND_ENDPOINT } from "@/server/email/mailer";

const URL_WITH_PARAMS = "https://app.mediva.rs/auth/confirm?token_hash=abc&type=invite&next=/auth/set-password";

describe("e-mail templates", () => {
  it("invites a clinic member in Serbian, with the link in the button and as text", () => {
    const mail = inviteEmail({ kind: "staff", url: URL_WITH_PARAMS, fullName: "Igor Jevtić" });
    expect(mail.subject).toBe("Poziv u Mediva");
    expect(mail.html).toContain("Zdravo, Igor Jevtić!");
    expect(mail.html).toContain('href="https://app.mediva.rs/auth/confirm?token_hash=abc&amp;type=invite&amp;next=/auth/set-password"');
    expect(mail.text).toContain(URL_WITH_PARAMS);
  });
  it("words a self-registration differently", () => {
    const mail = inviteEmail({ kind: "signup", url: URL_WITH_PARAMS });
    expect(mail.subject).toBe("Potvrdite e-mail za Mediva");
    expect(mail.text).toContain("Zdravo!");
  });
  it("escapes names so they cannot inject markup", () => {
    const mail = inviteEmail({ kind: "staff", url: URL_WITH_PARAMS, fullName: '<img src=x onerror="a">' });
    expect(mail.html).not.toContain("<img src=x");
    expect(mail.html).toContain("&lt;img src=x onerror=&quot;a&quot;&gt;");
  });
  it("has a password-reset e-mail that says what to do if it was not requested", () => {
    const mail = passwordResetEmail({ url: "https://app.mediva.rs/auth/confirm?token_hash=x&type=recovery" });
    expect(mail.subject).toBe("Mediva: postavljanje nove lozinke");
    expect(mail.text).toContain("Ako niste tražili novu lozinku");
  });
  it("tells the clinic a website request is waiting, links to the requests and names the clinic", () => {
    const mail = siteRequestEmail({ clinicName: "Osmeh", url: "https://app.mediva.rs/settings/site" });
    expect(mail.subject).toBe("Novi zahtev za termin sa sajta");
    expect(mail.text).toContain("sajta ordinacije Osmeh");
    expect(mail.html).toContain('href="https://app.mediva.rs/settings/site"');
  });
  it("escapes the clinic name in the website-request e-mail", () => {
    const mail = siteRequestEmail({ clinicName: "<b>X</b>", url: "https://app.mediva.rs/settings/site" });
    expect(mail.html).not.toContain("<b>X</b>");
  });
});

describe("Resend mailer", () => {
  const content = { subject: "S", html: "<p>H</p>", text: "T" };

  it("reads its configuration from the environment, with the Mediva sender by default", () => {
    expect(mailerConfigFromEnv({})).toEqual({ apiKey: null, from: DEFAULT_EMAIL_FROM, replyTo: null });
    expect(mailerConfigFromEnv({ RESEND_API_KEY: " k ", EMAIL_FROM: "X <x@y.rs>", EMAIL_REPLY_TO: "r@y.rs" })).toEqual({ apiKey: "k", from: "X <x@y.rs>", replyTo: "r@y.rs" });
  });
  it("is not configured without a key and refuses to send", async () => {
    const mailer = createResendMailer({ apiKey: null, from: DEFAULT_EMAIL_FROM, replyTo: null });
    expect(mailer.isConfigured()).toBe(false);
    await expect(mailer.send("a@b.rs", content)).rejects.toBeInstanceOf(EmailSendError);
  });
  it("sends attachments base64-encoded", async () => {
    const bodies: string[] = [];
    const fakeFetch = (async (_url: string, init: RequestInit) => { bodies.push(String(init.body)); return new Response("{}", { status: 200 }); }) as unknown as typeof fetch;

    await createResendMailer({ apiKey: "test-key", from: DEFAULT_EMAIL_FROM, replyTo: null }, fakeFetch)
      .send("a@b.rs", { ...content, attachments: [{ filename: "nalaz.pdf", content: new TextEncoder().encode("%PDF") }] });

    expect(JSON.parse(bodies[0]).attachments).toEqual([{ filename: "nalaz.pdf", content: "JVBERg==" }]);
  });
  it("posts the message to Resend with the key as a bearer token", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fakeFetch = (async (url: string, init: RequestInit) => { calls.push({ url, init }); return new Response("{}", { status: 200 }); }) as unknown as typeof fetch;
    await createResendMailer({ apiKey: "test-key", from: DEFAULT_EMAIL_FROM, replyTo: "office@mediva.rs" }, fakeFetch).send("a@b.rs", content);
    expect(calls[0].url).toBe(RESEND_ENDPOINT);
    expect((calls[0].init.headers as Record<string, string>).authorization).toBe("Bearer test-key");
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ from: DEFAULT_EMAIL_FROM, to: ["a@b.rs"], subject: "S", html: "<p>H</p>", text: "T", reply_to: "office@mediva.rs" });
  });
  it("reports a rejected message as an error with its HTTP status", async () => {
    const fakeFetch = (async () => new Response("bad", { status: 422 })) as unknown as typeof fetch;
    await expect(createResendMailer({ apiKey: "k", from: DEFAULT_EMAIL_FROM, replyTo: null }, fakeFetch).send("a@b.rs", content))
      .rejects.toMatchObject({ status: 422 });
  });
});

describe("e-mail links", () => {
  it("points to the app's confirm route with the token, type and next page", () => {
    expect(confirmLink("https://app.mediva.rs/", "h a", "invite")).toBe("https://app.mediva.rs/auth/confirm?token_hash=h+a&type=invite&next=/auth/set-password");
  });
  it("takes the next page from a callback URL, and refuses anything off-site", () => {
    expect(nextPathFrom("https://app.mediva.rs/auth/callback?next=/onboarding")).toBe("/onboarding");
    expect(nextPathFrom("https://app.mediva.rs/auth/callback?next=//evil.example")).toBe("/auth/set-password");
    expect(nextPathFrom("not a url")).toBe("/auth/set-password");
  });
});
