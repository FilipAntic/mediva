import { afterEach, describe, expect, it, vi } from "vitest";

const createBrowserClient = vi.fn(() => ({ auth: {} }));
vi.mock("@supabase/ssr", () => ({ createBrowserClient }));

const { createSupabaseBrowserClient } = await import("@/lib/supabase-browser");

describe("createSupabaseBrowserClient", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    createBrowserClient.mockClear();
  });

  it("uses Mediva's session cookie so the server sees the same session", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable-test-key");

    createSupabaseBrowserClient();

    expect(createBrowserClient).toHaveBeenCalledWith("https://project.supabase.test", "publishable-test-key", {
      cookieOptions: expect.objectContaining({ name: "sb-medora-auth", path: "/" }),
    });
  });

  it("fails with a clear error when the Supabase URL is missing", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable-test-key");

    expect(() => createSupabaseBrowserClient()).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
    expect(createBrowserClient).not.toHaveBeenCalled();
  });

  it("fails with a clear error when the publishable key is missing", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");

    expect(() => createSupabaseBrowserClient()).toThrow(/NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  });
});
