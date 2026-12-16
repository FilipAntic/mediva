import type { TableBlock } from "@/content/resources";

/** Tables with more columns than this break out of the text column; smaller ones stay inside it. */
const MAX_COLUMNS_IN_TEXT_WIDTH = 5;
/** With this many columns the value under the row title is clear on its own, so phone cards need no labels. */
const COLUMNS_WITHOUT_CARD_LABELS = 2;

/**
 * Article table. On phones every row becomes a card (row title, then "column name: value" pairs), unless the block
 * asks for `phoneLayout: "scroll"`. ARIA roles are explicit because `display: block` removes the table semantics.
 */
export function ArticleTable({ block }: { block: TableBlock }) {
  const isWide = block.head.length > MAX_COLUMNS_IN_TEXT_WIDTH;
  return (
    <figure className={`mt-8 ${isWide ? "lg:-mx-24 xl:-mx-40" : ""}`}>
      {block.phoneLayout === "scroll" ? <ScrollTable block={block} /> : <CardTable block={block} isWide={isWide} />}
      {block.caption && <figcaption className="mt-2 text-sm text-muted">{block.caption}</figcaption>}
    </figure>
  );
}

const rowHighlight = (row: string[]) => (row[0] === "Mediva" ? "bg-teal/5" : "");

function ScrollTable({ block }: { block: TableBlock }) {
  return (
    <div className="overflow-x-auto rounded-card border border-line">
      <table className="w-full min-w-[560px] border-collapse text-left text-sm">
        <thead className="bg-clinical/60">
          <tr>{block.head.map((name) => <th key={name} scope="col" className="px-3 py-2.5 align-bottom font-semibold text-ink">{name}</th>)}</tr>
        </thead>
        <tbody>
          {block.rows.map((row) => (
            <tr key={row[0]} className={`border-t border-line align-top ${rowHighlight(row)}`}>
              <th scope="row" className="px-3 py-2.5 font-semibold text-ink">{row[0]}</th>
              {row.slice(1).map((value, index) => <td key={block.head[index + 1]} className="px-3 py-2.5 text-ink/85">{value}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CardTable({ block, isWide }: { block: TableBlock; isWide: boolean }) {
  const hasCardLabels = block.head.length > COLUMNS_WITHOUT_CARD_LABELS;
  return (
    <div className="md:overflow-x-auto md:rounded-card md:border md:border-line">
      <table role="table" className={`w-full border-collapse text-left text-sm max-md:block ${isWide ? "md:min-w-[880px]" : ""}`}>
        <thead role="rowgroup" className="bg-clinical/60 max-md:sr-only">
          <tr role="row">{block.head.map((name) => <th key={name} role="columnheader" scope="col" className="px-3 py-2.5 align-bottom font-semibold text-ink">{name}</th>)}</tr>
        </thead>
        <tbody role="rowgroup" className="max-md:block max-md:space-y-3">
          {block.rows.map((row) => (
            <tr key={row[0]} role="row" className={`align-top max-md:block max-md:rounded-card max-md:border max-md:p-4 md:border-t border-line ${rowHighlight(row)}`}>
              <th role="rowheader" scope="row" className="font-semibold text-ink max-md:block max-md:text-base md:px-3 md:py-2.5">{row[0]}</th>
              {row.slice(1).map((value, index) => (
                <td key={block.head[index + 1]} role="cell" className={`text-ink/85 max-md:block max-md:text-base md:px-3 md:py-2.5 ${hasCardLabels ? "max-md:mt-2.5" : "max-md:mt-1"}`}>
                  {hasCardLabels && <span aria-hidden className="block text-sm text-muted md:hidden">{block.head[index + 1]}</span>}
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
