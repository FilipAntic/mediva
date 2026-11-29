import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7", referer: "https://example.test/sr/kontakt" }) }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "sr" }));

const { submitLead } = await import("@/server/lead-actions");

function form(fields: Record<string, string>, elapsedMs = 10_000) {
  const fd = new FormData();
  fd.set("elapsed", String(elapsedMs));
  fd.set("website", "");
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}
const valid = { requestType: "demo", name: "Ana Test", email: "ana@ordinacija.test", clinicName: "Ordinacija", clinicType: "dental", country: "RS", consent: "on" };

describe("submitLead (website server action)", () => {
  beforeEach(() => {
    vi.stubEnv("LEADS_API_URL", "https://app.test/api/public/leads");
    vi.stubEnv("LEADS_API_SECRET", "x".repeat(64));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("silently drops honeypot submissions (no delivery)", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const fd = form(valid);
    fd.set("website", "http://spam.example");
    expect(await submitLead({ status: "idle" }, fd)).toEqual({ status: "success" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects forms submitted faster than a person can fill them (duration from the browser, not clock comparison)", async () => {
    expect(await submitLead({ status: "idle" }, form(valid, 500))).toEqual({ status: "error", reason: "tooFast" });
    const noTiming = form(valid);
    noTiming.delete("elapsed");
    expect(await submitLead({ status: "idle" }, noTiming)).toEqual({ status: "error", reason: "tooFast" });
  });

  it("returns field error keys (translated in the UI) for invalid input", async () => {
    const r = await submitLead({ status: "idle" }, form({ ...valid, email: "nope", consent: "" }));
    expect(r).toEqual({ status: "invalid", errors: { email: "email", consent: "consent" } });
    // A general question requires the message.
    expect(await submitLead({ status: "idle" }, form({ ...valid, requestType: "contact", email: "q@ordinacija.test" }))).toEqual({ status: "invalid", errors: { message: "required" } });
  });

  it("development mode without configuration — never a fake success", async () => {
    vi.stubEnv("LEADS_API_URL", "");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(await submitLead({ status: "idle" }, form({ ...valid, email: "dev@ordinacija.test" }))).toEqual({ status: "dev" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("delivers to the app with the secret and a hashed IP (never the IP itself)", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 201 }));
    expect(await submitLead({ status: "idle" }, form({ ...valid, requestType: "contact", email: "b@ordinacija.test", message: "Pitanje" }))).toEqual({ status: "success" });
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://app.test/api/public/leads");
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${"x".repeat(64)}`);
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ kind: "contact", locale: "sr", sourcePath: "/sr/kontakt", consentVersion: "2026-11-29" });
    expect(body.ipHash).toMatch(/^[a-f0-9]{32}$/);
    expect(String(init.body)).not.toContain("203.0.113.7");
  });

  it("maps app errors to honest messages", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("{}", { status: 500 }));
    expect(await submitLead({ status: "idle" }, form({ ...valid, email: "c@ordinacija.test" }))).toEqual({ status: "error", reason: "server" });
  });
});
