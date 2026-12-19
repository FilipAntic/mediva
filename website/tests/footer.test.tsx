import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Footer } from "@/components/layout/footer";
import { renderWithIntl } from "./render";

vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));
vi.mock("@/components/layout/language-switcher", () => ({ LanguageSwitcher: () => null }));
vi.mock("@/components/layout/start-free-link", () => ({ StartFreeLink: () => null }));
vi.mock("@/components/layout/logo", () => ({ Logo: () => null }));

describe("footer", () => {
  it("links to the Mediva Facebook page in a new tab", async () => {
    renderWithIntl(await Footer());

    const facebookLink = screen.getByRole("link", { name: "Facebook" });

    expect(facebookLink).toHaveAttribute("href", "https://www.facebook.com/profile.php?id=61597051297844");
    expect(facebookLink).toHaveAttribute("target", "_blank");
    expect(facebookLink).toHaveAttribute("rel", "noopener noreferrer");
  });
});
