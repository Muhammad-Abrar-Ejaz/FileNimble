export type PdfTextFormat = 'text' | 'markdown' | 'html' | 'csv';

export function formatPdfText(lines: string[], format: PdfTextFormat): string {
  const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  if (format === 'html') return '<!doctype html><html lang="en"><meta charset="utf-8"><title>PDF text</title><body>' + lines.map(l => '<p>' + escape(l) + '</p>').join('\n') + '</body></html>';
  if (format === 'csv') return 'text\r\n' + lines.map(l => '"' + l.replace(/"/g, '""') + '"').join('\r\n');
  return lines.join(format === 'markdown' ? '\n\n' : '\n');
}

export async function extractPdfText(file: File, format: PdfTextFormat): Promise<string> {
  if (!file.size || file.size > 25 * 1024 * 1024) throw new Error('Choose a PDF up to 25 MiB.');
  const pdfjs = await import('pdfjs-dist');
  const assets = '/pdfjs/' + pdfjs.version + '/';
  pdfjs.GlobalWorkerOptions.workerSrc = assets + 'build/pdf.worker.min.mjs';
  const task = pdfjs.getDocument({data: new Uint8Array(await file.arrayBuffer()), cMapUrl: assets + 'cmaps/', cMapPacked: true, standardFontDataUrl: assets + 'standard_fonts/', enableXfa: false});
  try {
    const doc = await task.promise;
    if (doc.numPages > 200) throw new Error('PDFs must have at most 200 pages.');
    const lines: string[] = [];
    let size = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      let line = '';
      for (const item of content.items) {
        if (!('str' in item)) continue;
        line += (line ? ' ' : '') + item.str;
        if (item.hasEOL) { lines.push(line); size += line.length; line = ''; }
      }
      if (line) { lines.push(line); size += line.length; }
      if (size > 10 * 1024 * 1024) throw new Error('Extracted text exceeds 10 MiB.');
      page.cleanup();
    }
    if (!lines.some(l => l.trim())) throw new Error('No selectable text found. Scanned PDFs require OCR.');
    return formatPdfText(lines, format);
  } finally { await task.destroy(); }
}
