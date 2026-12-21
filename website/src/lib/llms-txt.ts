/**
 * llms.txt (https://llmstxt.org): a plain Markdown summary of the site for AI tools. Built only from content
 * that is already on the website (messages, plans, features, articles), so it never says more than the pages do.
 */
export interface LlmsLink {
  label: string;
  url: string;
  note?: string;
}

export interface LlmsTxtContent {
  title: string;
  summary: string;
  details: string[];
  sections: { title: string; links: LlmsLink[] }[];
}

function linkLine({ label, url, note }: LlmsLink): string {
  return note ? `- [${label}](${url}): ${note}` : `- [${label}](${url})`;
}

/** Markdown in the llms.txt layout: H1, a one-paragraph blockquote, details, then H2 sections of links. */
export function buildLlmsTxt(content: LlmsTxtContent): string {
  const sections = content.sections
    .filter((s) => s.links.length > 0)
    .map((s) => [`## ${s.title}`, "", ...s.links.map(linkLine)].join("\n"));
  const blockquote = `> ${content.summary.replace(/\s*\n\s*/g, " ")}`;
  return [`# ${content.title}`, blockquote, ...content.details, ...sections].join("\n\n") + "\n";
}
