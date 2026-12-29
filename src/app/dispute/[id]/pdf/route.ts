import { todayDateOnly } from "@/lib/coverage-check";
import {
  composeEvidenceSummary,
  extractSummaryParagraph,
  letterWithEnclosures,
} from "@/lib/disputes/letter";
import { loadPack } from "@/lib/disputes/load";
import { buildTextPdf, type PdfBlock } from "@/lib/pdf";

function blocksFromText(title: string, text: string): PdfBlock[] {
  const blocks: PdfBlock[] = [{ type: "title", text: title }, { type: "rule" }];
  for (const part of text.split(/\n{2,}/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const lines = trimmed.split("\n");
    const first = lines[0].trim();
    const isHeading = /^[A-Z][A-Z0-9 ,'&-]{2,}$/.test(first) && lines.length > 1;
    if (isHeading) {
      blocks.push({ type: "heading", text: first.replace(/:$/, "") });
      blocks.push({ type: "paragraph", text: lines.slice(1).join("\n") });
    } else {
      blocks.push({ type: "paragraph", text: trimmed });
    }
  }
  return blocks;
}

/** Downloads the dispute letter or the evidence summary as a PDF. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadPack(id);
  if (!loaded) return new Response("Not found", { status: 404 });

  const kind = new URL(request.url).searchParams.get("kind") === "summary" ? "summary" : "letter";
  const { facts, evidence, pack } = loaded;

  let title: string;
  let text: string;
  let fileName: string;
  if (kind === "summary") {
    const paragraph = extractSummaryParagraph(pack.evidence_summary, facts.description);
    text = composeEvidenceSummary(facts, { today: todayDateOnly(), summary: paragraph, evidence });
    title = "Evidence summary";
    fileName = "recoursly-evidence-summary.pdf";
  } else {
    const letter = pack.generated_letter ?? facts.description;
    text = letterWithEnclosures(letter, evidence);
    title = `Dispute of a charge to ${facts.merchant}`;
    fileName = "recoursly-dispute-letter.pdf";
  }

  const pdf = buildTextPdf(blocksFromText(title, text), {
    footer: `${facts.institutionName} dispute pack - prepared with Recoursly (general information, not legal advice)`,
  });

  return new Response(Buffer.from(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${fileName}"`,
      "cache-control": "private, no-store",
    },
  });
}
