import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { ArticleTable } from "@/components/marketing/article-table";

describe("article table", () => {
  it("labels every value with its column name when a row has several values", () => {
    render(<ArticleTable block={{ type: "table", head: ["Program", "Cena", "SMS"], rows: [["Mediva", "20 €", "Uskoro"]] }} />);
    const row = screen.getByRole("row", { name: /20 €/ });
    expect(within(row).getByText("Cena")).toBeInTheDocument();
    expect(within(row).getByText("SMS")).toBeInTheDocument();
  });

  it("shows no label when a row has a single value", () => {
    render(<ArticleTable block={{ type: "table", head: ["Dokument", "Rok"], rows: [["Karton", "Trajno"]] }} />);
    expect(screen.getAllByText("Rok")).toHaveLength(1);
  });

  it("keeps a plain table when the block asks for scrolling", () => {
    render(<ArticleTable block={{ type: "table", phoneLayout: "scroll", head: ["#", "Zub", "Cena"], rows: [["1", "36", "[iznos]"]] }} />);
    expect(screen.getAllByText("Zub")).toHaveLength(1);
  });
});
