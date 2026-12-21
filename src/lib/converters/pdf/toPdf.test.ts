import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import {
  normalizeForPdfFont,
  convertTxtToPdf,
  convertMarkdownToPdf,
  convertCsvToPdf,
  TO_PDF_LIMITS,
} from './toPdf';

describe('toPdf converters', () => {
  it('normalizes smart punctuation and counts unsupported glyphs', () => {
    const res = normalizeForPdfFont('Hello \u201cworld\u201d \u2014 \u2603');
    expect(res.text).toBe('Hello "world" - ?');
    expect(res.replaced).toBe(1);
  });

  it('converts multi-line plain text into a valid PDF', async () => {
    const out = await convertTxtToPdf('Line one\n\nLine two with content.', 'notes.txt', {
      pageSize: 'a4',
    });
    expect(out.name).toBe('notes.pdf');
    expect(out.mimeType).toBe('application/pdf');
    expect(out.pageCount).toBe(1);
    const bytes = new Uint8Array(await out.blob.arrayBuffer());
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    URL.revokeObjectURL(out.blobUrl);
  });

  it('converts Markdown tokens into a valid PDF without executing HTML', async () => {
    const md = '# Title\n\nParagraph with **bold** text.\n\n- Item A\n- Item B\n\n---\n\n```js\nconst x = 1;\n```';
    const out = await convertMarkdownToPdf(md, 'readme.md');
    expect(out.name).toBe('readme.pdf');
    expect(out.pageCount).toBe(1);
    const doc = await PDFDocument.load(new Uint8Array(await out.blob.arrayBuffer()));
    expect(doc.getPageCount()).toBe(1);
    URL.revokeObjectURL(out.blobUrl);
  });

  it('converts CSV into a paginated PDF table', async () => {
    const rows = ['Name,Role,City'];
    for (let i = 0; i < 80; i++) rows.push(`User ${i},Engineer,City ${i}`);
    const out = await convertCsvToPdf(rows.join('\n'), 'team.csv', { pageSize: 'a4' });
    expect(out.name).toBe('team.pdf');
    expect(out.pageCount).toBeGreaterThanOrEqual(2);
    URL.revokeObjectURL(out.blobUrl);
  });

  it('rejects empty and oversized inputs cleanly', async () => {
    await expect(convertTxtToPdf('   ', 'empty.txt')).rejects.toThrow(/empty/i);
    await expect(convertMarkdownToPdf('', 'empty.md')).rejects.toThrow(/empty/i);
    await expect(convertCsvToPdf('', 'empty.csv')).rejects.toThrow(/empty/i);
    await expect(
      convertTxtToPdf('a'.repeat(TO_PDF_LIMITS.textBytes + 1), 'big.txt')
    ).rejects.toThrow(/2 MiB/i);
  });
});
