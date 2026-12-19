import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Footer } from "@/components/layout/footer";
import { renderWithIntl } from "./render";

vi.mock("next-intl/server", () => ({ getLocale: async () => "sr", getTranslations: async () => (key: string) => key }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));
vi.mock("@/components/layout/language-switcher", () => ({ LanguageSwitcher: () => null }));
vi.mock("@/components/layout/start-free-link", () => ({ StartFreeLink: () => null }));
vi.mock("@/components/layout/logo", () => ({ Logo: () => null }));

describe("footer", () => {
  it.each([
    ["Facebook", "https://www.facebook.com/profile.php?id=61597051297844"],
    ["Instagram", "https://www.instagram.com/mediva_rs/"],
  ])("links to the Mediva %s page in a new tab", async (name, url) => {
    renderWithIntl(await Footer());

    const profileLink = screen.getByRole("link", { name });

    expect(profileLink).toHaveAttribute("href", url);
    expect(profileLink).toHaveAttribute("target", "_blank");
    expect(profileLink).toHaveAttribute("rel", "noopener noreferrer");
  });
});
