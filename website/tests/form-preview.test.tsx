import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it } from "vitest";
import { FormPreview } from "@/components/marketing/form-preview";
import { renderWithIntl } from "./render";

const FORM = { file: "upitnik-za-anamnezu", title: "Upitnik za anamnezu", pageCount: 2 };

// jsdom has no modal dialogs; the browser's own close() also fires "close".
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; fireEvent(this, new Event("close")); };
});

async function openPreview() {
  renderWithIntl(<FormPreview form={FORM}><a href="#pdf">PDF</a></FormPreview>);
  await userEvent.click(screen.getByRole("button", { name: /Pogledajte/ }));
}

describe("form preview", () => {
  it("loads no images before it is opened", () => {
    renderWithIntl(<FormPreview form={FORM}>{null}</FormPreview>);

    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("shows every page and the download links", async () => {
    await openPreview();

    expect(screen.getByRole("dialog", { name: FORM.title })).toBeInTheDocument();
    expect(screen.getAllByRole("img").map((image) => image.getAttribute("alt"))).toEqual(["Upitnik za anamnezu, 1. strana", "Upitnik za anamnezu, 2. strana"]);
    expect(screen.getByRole("link", { name: "PDF" })).toBeInTheDocument();
  });

  it("closes with the close button", async () => {
    await openPreview();

    await userEvent.click(screen.getByRole("button", { name: "Zatvorite pregled" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes with a click beside it, not with a click on a page", async () => {
    await openPreview();

    await userEvent.click(screen.getAllByRole("img")[0]);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("dialog"));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
