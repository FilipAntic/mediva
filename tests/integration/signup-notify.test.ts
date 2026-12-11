import { describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { registerClinic } from "@/server/services/signup";
import type { Mailer } from "@/server/email/mailer";
import type { EmailContent } from "@/server/email/templates";
import { createUser } from "../helpers";

function fakeMailer(fail = false) {
  const sent: { to: string; content: EmailContent }[] = [];
  const mailer: Mailer & { sent: typeof sent } = {
    sent,
    isConfigured: () => true,
    async send(to, content) {
      if (fail) throw new Error("down");
      sent.push({ to, content });
    },
  };
  return mailer;
}

const form = (clinicName: string) => ({ clinicName, city: "Niš", acceptTerms: "on", isProvider: "on", title: "dr" });

describe("a clinic registering through the website", () => {
  it("e-mails the platform admins with the clinic, its owner and a link", async () => {
    const admin = await createUser("Platform Admin Mejl");
    await prisma.user.update({ where: { id: admin.id }, data: { isPlatformAdmin: true } });
    const owner = await createUser("Nova Vlasnica");
    const mailer = fakeMailer();

    const tenant = await registerClinic(owner.id, form("Ordinacija Novi Mejl"), { enabled: true, termsVersion: "v1", mailer });

    const mail = mailer.sent.find((m) => m.to === admin.email);
    expect(mail?.content.subject).toBe("Nova ordinacija se registrovala: Ordinacija Novi Mejl");
    expect(mail?.content.text).toContain(owner.email);
    expect(mail?.content.text).toContain(`/platform/tenants/${tenant.id}`);
    expect(mailer.sent.some((m) => m.to === owner.email)).toBe(false);
  });

  it("still registers the clinic when the e-mail cannot be sent", async () => {
    const owner = await createUser("Vlasnik Bez Mejla");

    const tenant = await registerClinic(owner.id, form("Ordinacija Pad Mejla"), { enabled: true, termsVersion: "v1", mailer: fakeMailer(true) });

    expect(tenant.id).toBeTruthy();
  });
});
