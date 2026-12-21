import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';
import { marked } from 'marked';
import { parseCsv } from '@/lib/converters/data/csv';
import { convertSvgToRaster } from '@/lib/converters/image/svg';
import { sanitizeFilename } from '@/lib/utils';

export const TO_PDF_LIMITS = {
  textBytes: 2 * 1024 * 1024, // 2 MiB
  csvBytes: 5 * 1024 * 1024, // 5 MiB
  csvMaxRows: 2000,
  csvMaxCols: 20,
  svgBytes: 5 * 1024 * 1024, // 5 MiB
  maxPages: 200,
} as const;

export interface ToPdfOutput {
  name: string;
  size: number;
  blob: Blob;
  blobUrl: string;
  mimeType: 'application/pdf';
  pageCount: number;
  replacedChars: number;
}

const PAGE_DIMS = {
  a4: { width: 595.28, height: 841.89 },
  letter: { width: 612, height: 792 },
} as const;

/**
 * Normalizes text to printable WinAnsi characters supported by pdf-lib StandardFonts.
 * Replaces unsupported glyphs with '?' and counts replacements so users are informed.
 */
export function normalizeForPdfFont(input: string): { text: string; replaced: number } {
  const mapped = input
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, '  ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00a0/g, ' ');

  let replaced = 0;
  let out = '';
  for (const ch of mapped) {
    const code = ch.codePointAt(0) ?? 0;
    if (ch === '\n' || (code >= 0x20 && code <= 0x7e) || (code >= 0xa1 && code <= 0xff)) {
      out += ch;
    } else {
      out += '?';
      replaced++;
    }
  }
  return { text: out, replaced };
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const lines: string[] = [];
  const paragraphs = text.split('\n');

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        // Break overly long single words safely
        if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (font.widthOfTextAtSize(chunk + ch, fontSize) > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines;
}

function outputName(originalName: string): string {
  const base = originalName.replace(/\.[^/.]+$/, '');
  return `${sanitizeFilename(base) || 'document'}.pdf`;
}

function buildOutput(
  bytes: Uint8Array,
  originalName: string,
  pageCount: number,
  replacedChars: number
): ToPdfOutput {
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
  return {
    name: outputName(originalName),
    size: blob.size,
    blob,
    blobUrl: URL.createObjectURL(blob),
    mimeType: 'application/pdf',
    pageCount,
    replacedChars,
  };
}

/**
 * Converts a plain text (.txt) string/file into a clean paginated PDF.
 */
export async function convertTxtToPdf(
  text: string,
  originalFilename: string,
  options: { pageSize?: 'a4' | 'letter'; margin?: number; fontSize?: number } = {}
): Promise<ToPdfOutput> {
  if (!text || !text.trim()) throw new Error('The text file is empty.');
  if (text.length > TO_PDF_LIMITS.textBytes) {
    throw new Error('Text files must be 2 MiB or smaller for browser PDF layout.');
  }

  const dims = PAGE_DIMS[options.pageSize || 'a4'];
  const margin = Math.min(Math.max(options.margin ?? 48, 24), 108);
  const fontSize = Math.min(Math.max(options.fontSize ?? 11, 8), 24);
  const lineHeight = fontSize * 1.4;

  const { text: cleanText, replaced } = normalizeForPdfFont(text);
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  const usableWidth = dims.width - margin * 2;
  const lines = wrapText(cleanText, font, fontSize, usableWidth);

  let page = doc.addPage([dims.width, dims.height]);
  let y = dims.height - margin - fontSize;

  for (const line of lines) {
    if (y < margin) {
      if (doc.getPageCount() >= TO_PDF_LIMITS.maxPages) {
        throw new Error(`Document exceeds the ${TO_PDF_LIMITS.maxPages}-page browser limit.`);
      }
      page = doc.addPage([dims.width, dims.height]);
      y = dims.height - margin - fontSize;
    }
    if (line) {
      page.drawText(line, { x: margin, y, size: fontSize, font, color: rgb(0.12, 0.14, 0.18) });
    }
    y -= lineHeight;
  }

  const pdfBytes = await doc.save();
  return buildOutput(pdfBytes, originalFilename, doc.getPageCount(), replaced);
}

/**
 * Converts Markdown into a structured paginated PDF using marked lexer tokens (no HTML execution).
 */
export async function convertMarkdownToPdf(
  markdown: string,
  originalFilename: string,
  options: { pageSize?: 'a4' | 'letter'; margin?: number } = {}
): Promise<ToPdfOutput> {
  if (!markdown || !markdown.trim()) throw new Error('The Markdown file is empty.');
  if (markdown.length > TO_PDF_LIMITS.textBytes) {
    throw new Error('Markdown files must be 2 MiB or smaller for browser PDF layout.');
  }

  const dims = PAGE_DIMS[options.pageSize || 'a4'];
  const margin = Math.min(Math.max(options.margin ?? 48, 24), 108);
  const usableWidth = dims.width - margin * 2;

  const { text: cleanMd, replaced } = normalizeForPdfFont(markdown);
  const tokens = marked.lexer(cleanMd);

  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);

  let page = doc.addPage([dims.width, dims.height]);
  let y = dims.height - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin) {
      if (doc.getPageCount() >= TO_PDF_LIMITS.maxPages) {
        throw new Error(`Document exceeds the ${TO_PDF_LIMITS.maxPages}-page browser limit.`);
      }
      page = doc.addPage([dims.width, dims.height]);
      y = dims.height - margin;
    }
  };

  const drawWrapped = (
    text: string,
    font: PDFFont,
    size: number,
    indent = 0,
    color = rgb(0.12, 0.14, 0.18),
    spaceAfter = 6
  ) => {
    const lineH = size * 1.38;
    const lines = wrapText(text, font, size, Math.max(usableWidth - indent, 40));
    for (const line of lines) {
      ensureSpace(lineH);
      y -= lineH;
      if (line) {
        page.drawText(line, { x: margin + indent, y, size, font, color });
      }
    }
    y -= spaceAfter;
  };

  for (const token of tokens) {
    if (token.type === 'heading') {
      const sizes = [22, 18, 15, 13, 12, 11];
      const size = sizes[Math.min(Math.max(token.depth - 1, 0), 5)];
      y -= token.depth === 1 ? 4 : 8;
      drawWrapped(token.text.replace(/[*_`]/g, ''), bold, size, 0, rgb(0.06, 0.09, 0.16), 8);
    } else if (token.type === 'paragraph') {
      drawWrapped(token.text.replace(/[*_`]/g, ''), regular, 11, 0, rgb(0.15, 0.18, 0.22), 8);
    } else if (token.type === 'blockquote') {
      drawWrapped(token.text.replace(/^>\s?/gm, '').replace(/[*_`]/g, ''), regular, 10.5, 16, rgb(0.32, 0.36, 0.42), 8);
    } else if (token.type === 'code') {
      const codeLines = token.text.split('\n');
      for (const line of codeLines) {
        drawWrapped(line || ' ', mono, 9, 10, rgb(0.12, 0.16, 0.24), 1);
      }
      y -= 8;
    } else if (token.type === 'list') {
      for (let i = 0; i < token.items.length; i++) {
        const item = token.items[i];
        const bullet = token.ordered ? `${i + 1}. ` : '- ';
        drawWrapped(`${bullet}${item.text.replace(/[*_`]/g, '')}`, regular, 11, 14, rgb(0.15, 0.18, 0.22), 3);
      }
      y -= 6;
    } else if (token.type === 'hr') {
      ensureSpace(16);
      y -= 8;
      page.drawLine({
        start: { x: margin, y },
        end: { x: dims.width - margin, y },
        thickness: 0.75,
        color: rgb(0.78, 0.82, 0.88),
      });
      y -= 10;
    }
  }

  const pdfBytes = await doc.save();
  return buildOutput(pdfBytes, originalFilename, doc.getPageCount(), replaced);
}

/**
 * Converts CSV tabular data into a paginated PDF table using standard Helvetica fonts.
 */
export async function convertCsvToPdf(
  csvText: string,
  originalFilename: string,
  options: {
    pageSize?: 'a4' | 'letter';
    orientation?: 'portrait' | 'landscape';
    margin?: number;
  } = {}
): Promise<ToPdfOutput> {
  if (!csvText || !csvText.trim()) throw new Error('The CSV file is empty.');
  if (csvText.length > TO_PDF_LIMITS.csvBytes) {
    throw new Error('CSV files must be 5 MiB or smaller for browser PDF table rendering.');
  }

  const { text: cleanCsv, replaced } = normalizeForPdfFont(csvText);
  const rows = parseCsv(cleanCsv, {
    maxRows: TO_PDF_LIMITS.csvMaxRows,
    maxCols: TO_PDF_LIMITS.csvMaxCols,
  });
  if (rows.length === 0) throw new Error('No rows found in CSV file.');

  const colCount = Math.max(...rows.map((r) => r.length));
  if (colCount < 1 || colCount > TO_PDF_LIMITS.csvMaxCols) {
    throw new Error(`CSV-to-PDF supports between 1 and ${TO_PDF_LIMITS.csvMaxCols} columns.`);
  }

  const baseDims = PAGE_DIMS[options.pageSize || 'a4'];
  const landscape = options.orientation === 'landscape' || (options.orientation !== 'portrait' && colCount > 6);
  const width = landscape ? baseDims.height : baseDims.width;
  const height = landscape ? baseDims.width : baseDims.height;
  const margin = Math.min(Math.max(options.margin ?? 32, 18), 72);
  const tableWidth = width - margin * 2;
  const colWidth = tableWidth / colCount;
  const fontSize = Math.max(6.5, Math.min(9.5, 110 / colCount));
  const rowHeight = fontSize + 8;

  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const truncate = (val: string, font: PDFFont, maxW: number) => {
    const clean = val.replace(/\n/g, ' ');
    if (font.widthOfTextAtSize(clean, fontSize) <= maxW) return clean;
    let out = clean;
    while (out.length > 1 && font.widthOfTextAtSize(`${out}...`, fontSize) > maxW) {
      out = out.slice(0, -1);
    }
    return `${out}...`;
  };

  let page = doc.addPage([width, height]);
  let y = height - margin;

  const drawRow = (cells: string[], isHeader: boolean) => {
    const f = isHeader ? bold : regular;
    if (isHeader) {
      page.drawRectangle({
        x: margin,
        y: y - rowHeight,
        width: tableWidth,
        height: rowHeight,
        color: rgb(0.93, 0.95, 0.98),
      });
    }
    page.drawLine({
      start: { x: margin, y: y - rowHeight },
      end: { x: margin + tableWidth, y: y - rowHeight },
      thickness: 0.4,
      color: rgb(0.8, 0.83, 0.88),
    });
    for (let c = 0; c < colCount; c++) {
      const val = truncate(cells[c] ?? '', f, colWidth - 6);
      page.drawText(val, {
        x: margin + c * colWidth + 3,
        y: y - rowHeight + 4,
        size: fontSize,
        font: f,
        color: rgb(0.1, 0.13, 0.18),
      });
    }
    y -= rowHeight;
  };

  const headerRow = rows[0];
  drawRow(headerRow, true);

  for (let r = 1; r < rows.length; r++) {
    if (y - rowHeight < margin) {
      if (doc.getPageCount() >= TO_PDF_LIMITS.maxPages) {
        throw new Error(`Table exceeds the ${TO_PDF_LIMITS.maxPages}-page browser limit.`);
      }
      page = doc.addPage([width, height]);
      y = height - margin;
      drawRow(headerRow, true);
    }
    drawRow(rows[r], false);
  }

  const pdfBytes = await doc.save();
  return buildOutput(pdfBytes, originalFilename, doc.getPageCount(), replaced);
}

/**
 * Safely sanitizes an SVG, rasterizes it via Canvas to PNG, and embeds it into a PDF page.
 */
export async function convertSvgToPdf(
  file: Blob,
  originalFilename: string,
  options: {
    pageSize?: 'fit' | 'a4' | 'letter';
    orientation?: 'portrait' | 'landscape' | 'auto';
    margin?: number;
    scale?: number;
  } = {}
): Promise<ToPdfOutput> {
  const raster = await convertSvgToRaster(file, originalFilename, {
    targetFormat: 'png',
    scale: options.scale ?? 2,
  });

  try {
    const pngBytes = new Uint8Array(await raster.blob.arrayBuffer());
    const doc = await PDFDocument.create();
    const img = await doc.embedPng(pngBytes);
    const margin = Math.min(Math.max(options.margin ?? 20, 0), 108);

    const imgW = raster.width || img.width;
    const imgH = raster.height || img.height;

    if (options.pageSize === 'fit') {
      const page = doc.addPage([imgW + margin * 2, imgH + margin * 2]);
      page.drawImage(img, { x: margin, y: margin, width: imgW, height: imgH });
    } else {
      const dims = PAGE_DIMS[options.pageSize || 'a4'];
      const landscape =
        options.orientation === 'landscape' || (options.orientation !== 'portrait' && imgW > imgH);
      const pw = landscape ? dims.height : dims.width;
      const ph = landscape ? dims.width : dims.height;
      const availW = pw - margin * 2;
      const availH = ph - margin * 2;
      const s = Math.min(availW / imgW, availH / imgH);
      const dw = imgW * s;
      const dh = imgH * s;
      const page = doc.addPage([pw, ph]);
      page.drawImage(img, {
        x: margin + (availW - dw) / 2,
        y: margin + (availH - dh) / 2,
        width: dw,
        height: dh,
      });
    }

    const pdfBytes = await doc.save();
    return buildOutput(pdfBytes, originalFilename, 1, 0);
  } finally {
    URL.revokeObjectURL(raster.blobUrl);
  }
}
