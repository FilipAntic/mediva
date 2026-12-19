import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DownloadLink, TrackedDemoLink } from "@/components/analytics/tracked-links";
import { renderWithIntl } from "./render";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href, onClick }: { children: React.ReactNode; href: string; onClick: () => void }) => <a href={`#${href}`} onClick={onClick}>{children}</a>,
}));

const setGtag = (gtag: unknown) => Object.assign(window, { gtag });
const renderDownload = () => renderWithIntl(<DownloadLink href="#plan-terapije.pdf" form="plan-terapije" format="pdf">PDF</DownloadLink>);

afterEach(() => setGtag(undefined));

describe("tracked links", () => {
  it("reports which form was downloaded and in which format", async () => {
    const gtag = vi.fn();
    setGtag(gtag);
    renderDownload();

    await userEvent.click(screen.getByRole("link", { name: "PDF" }));

    expect(gtag).toHaveBeenCalledExactlyOnceWith("event", "form_download", { form: "plan-terapije", format: "pdf" });
  });

  it("reports where on the page the demo link was clicked", async () => {
    const gtag = vi.fn();
    setGtag(gtag);
    renderWithIntl(<TrackedDemoLink placement="bridge">Demo</TrackedDemoLink>);

    await userEvent.click(screen.getByRole("link", { name: "Demo" }));

    expect(gtag).toHaveBeenCalledExactlyOnceWith("event", "demo_click", { placement: "bridge" });
  });

  it("downloads without an error when analytics is not loaded (no consent)", async () => {
    renderDownload();
    const link = screen.getByRole("link", { name: "PDF" });

    await userEvent.click(link);

    expect(link).toHaveAttribute("download");
  });
});
