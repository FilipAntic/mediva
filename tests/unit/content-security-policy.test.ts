import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy, createCspNonce } from "@/lib/content-security-policy";

const SUPABASE_URL = "https://project.supabase.co";

function directivesOf(policy: string): Map<string, string[]> {
  return new Map(policy.split("; ").map((directive) => {
    const [name, ...sources] = directive.split(" ");
    return [name, sources];
  }));
}

const production = (nonce = "abc123") =>
  directivesOf(buildContentSecurityPolicy({ nonce, supabaseUrl: SUPABASE_URL, isDevelopment: false }));

describe("content security policy", () => {
  it("allows scripts only with this request's nonce, never inline or eval in production", () => {
    const scripts = production("n0nce").get("script-src");

    expect(scripts).toEqual(["'self'", "'nonce-n0nce'", "'strict-dynamic'"]);
  });

  it("allows eval in development only, for React's error stacks", () => {
    const policy = directivesOf(buildContentSecurityPolicy({ nonce: "n", supabaseUrl: SUPABASE_URL, isDevelopment: true }));

    expect(policy.get("script-src")).toContain("'unsafe-eval'");
  });

  it("lets the page talk to and show images from Supabase's origin only, without its path", () => {
    const policy = directivesOf(buildContentSecurityPolicy({ nonce: "n", supabaseUrl: `${SUPABASE_URL}/some/path`, isDevelopment: false }));

    expect(policy.get("connect-src")).toEqual(["'self'", SUPABASE_URL]);
    expect(policy.get("img-src")).toContain(SUPABASE_URL);
  });

  it("blocks plugins, base-tag hijacking, foreign form targets and framing by other sites", () => {
    const policy = production();

    expect(policy.get("object-src")).toEqual(["'none'"]);
    expect(policy.get("base-uri")).toEqual(["'none'"]);
    expect(policy.get("form-action")).toEqual(["'self'"]);
    expect(policy.get("frame-ancestors")).toEqual(["'none'"]);
  });

  it("rejects an invalid Supabase URL instead of building a broken policy", () => {
    expect(() => buildContentSecurityPolicy({ nonce: "n", supabaseUrl: "not a url", isDevelopment: false })).toThrow();
  });
});

describe("CSP nonce", () => {
  it("is different on every request", () => {
    expect(createCspNonce()).not.toBe(createCspNonce());
  });

  it("is base64 of 16 bytes, safe inside the header", () => {
    expect(createCspNonce()).toMatch(/^[A-Za-z0-9+/]{22}==$/);
  });
});
