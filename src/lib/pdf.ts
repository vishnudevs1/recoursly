/**
 * A tiny PDF writer for plain-text documents, with no extra libraries.
 *
 * It lays out paragraphs in Helvetica on A4 pages, wrapping long lines and
 * starting a new page when needed. Good enough for a dispute letter or an
 * evidence summary, and small enough to keep on the free plan.
 */

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 56;
const BODY_SIZE = 11;
const LINE_HEIGHT = 16;
const PARAGRAPH_GAP = 10;

export type PdfBlock =
  | { type: "title"; text: string }
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "small"; text: string }
  | { type: "rule" };

/** Characters outside the PDF's basic Latin set, mapped to safe look-alikes. */
const REPLACEMENTS: Record<string, string> = {
  "\u2018": "'",
  "\u2019": "'",
  "\u201a": ",",
  "\u201c": '"',
  "\u201d": '"',
  "\u2013": "-",
  "\u2014": "-",
  "\u2026": "...",
  "\u2022": "-",
  "\u00a0": " ",
  "\u20ac": "EUR ",
  "\u00a3": "GBP ",
  "\u20b9": "INR ",
};

function pdfSafe(text: string): string {
  return text
    .replace(
      /[\u2018\u2019\u201a\u201c\u201d\u2013\u2014\u2026\u2022\u00a0\u20ac\u00a3\u20b9]/g,
      (char) => REPLACEMENTS[char] ?? char,
    )
    .replace(/[^\x20-\x7e\n]/g, "?")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

/** Rough Helvetica width: works well enough for wrapping and keeps this file small. */
function textWidth(text: string, size: number): number {
  let units = 0;
  for (const char of text) {
    if ("iljt.,;:'|!".includes(char)) units += 0.3;
    else if ("mwMW@".includes(char)) units += 0.85;
    else if (char === " ") units += 0.28;
    else if (char >= "A" && char <= "Z") units += 0.68;
    else units += 0.54;
  }
  return units * size;
}

function wrap(text: string, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const words = rawLine.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (current && textWidth(candidate, size) > maxWidth) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

type Page = string[];

/** Builds a PDF file from simple blocks. Returns the file's bytes. */
export function buildTextPdf(blocks: PdfBlock[], options?: { footer?: string }): Uint8Array {
  const usableWidth = PAGE_WIDTH - MARGIN * 2;
  const pages: Page[] = [];
  let page: Page = [];
  let y = PAGE_HEIGHT - MARGIN;

  const newPage = () => {
    pages.push(page);
    page = [];
    y = PAGE_HEIGHT - MARGIN;
  };
  const room = (needed: number) => {
    if (y - needed < MARGIN + 14) newPage();
  };
  const draw = (text: string, size: number, font: "F1" | "F2", gray = 0) => {
    room(LINE_HEIGHT);
    y -= LINE_HEIGHT;
    page.push(
      `BT /${font} ${size} Tf ${gray} g ${MARGIN} ${y.toFixed(2)} Td (${pdfSafe(text)}) Tj ET`,
    );
  };

  for (const block of blocks) {
    if (block.type === "title") {
      wrap(block.text, 17, usableWidth).forEach((line) => draw(line, 17, "F2"));
      y -= PARAGRAPH_GAP;
    } else if (block.type === "heading") {
      y -= 4;
      wrap(block.text, 11.5, usableWidth).forEach((line) => draw(line, 11.5, "F2"));
      y -= 3;
    } else if (block.type === "paragraph") {
      for (const paragraphLine of block.text.split(/\n/)) {
        wrap(paragraphLine, BODY_SIZE, usableWidth).forEach((line) => draw(line, BODY_SIZE, "F1"));
      }
      y -= PARAGRAPH_GAP;
    } else if (block.type === "small") {
      wrap(block.text, 8.5, usableWidth).forEach((line) => draw(line, 8.5, "F1", 0.4));
      y -= 6;
    } else if (block.type === "rule") {
      room(14);
      y -= 7;
      page.push(
        `0.8 G 0.6 w ${MARGIN} ${y.toFixed(2)} m ${(PAGE_WIDTH - MARGIN).toFixed(2)} ${y.toFixed(2)} l S 0 G`,
      );
      y -= 6;
    }
  }
  pages.push(page);

  const footer = options?.footer;
  const streams: string[] = [];
  pages.forEach((lines, index) => {
    const footerLine = footer
      ? `BT /F1 8 Tf 0.4 g ${MARGIN} 30 Td (${pdfSafe(`${footer}  -  Page ${index + 1} of ${pages.length}`)}) Tj ET`
      : "";
    streams.push([...lines, footerLine].filter(Boolean).join("\n"));
  });

  // Object layout: 1 catalog, 2 pages, 3 font (regular), 4 font (bold), then per page: page + content.
  const objectCount = 4 + pages.length * 2;
  const objects: string[] = new Array(objectCount + 1).fill("");
  const fontRegular = 3;
  const fontBold = 4;
  const pageIds: number[] = [];
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[fontRegular] =
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objects[fontBold] =
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  pages.forEach((_, index) => {
    const pageId = 5 + index * 2;
    const contentId = pageId + 1;
    pageIds.push(pageId);
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontBold} 0 R >> >> /Contents ${contentId} 0 R >>`;
    const stream = streams[index];
    objects[contentId] =
      `<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`;
  });
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`;

  let output = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let id = 1; id <= objectCount; id += 1) {
    offsets.push(Buffer.byteLength(output, "latin1"));
    output += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(output, "latin1");
  output += `xref\n0 ${objectCount + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    output += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  output += `trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Uint8Array.from(Buffer.from(output, "latin1"));
}
