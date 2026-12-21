import JSZip from 'jszip';

export type DocxFormat = 'text' | 'html' | 'markdown';

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function convertDocx(file: File, format: DocxFormat): Promise<string> {
  if (!file.name.toLowerCase().endsWith('.docx') || file.size > 10 * 1024 * 1024 || !file.size) {
    throw new Error('Choose a non-empty DOCX file up to 10 MiB.');
  }
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const entry = zip.file('word/document.xml');
  if (!entry) throw new Error('This file has no Word document body.');
  const xml = await entry.async('string');
  if (xml.length > 20 * 1024 * 1024) throw new Error('Document body exceeds the supported size.');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('The document body could not be read.');
  const ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const elements = (root: Document | Element, name: string): Element[] => Array.from(root.getElementsByTagName('*')).filter(el => el.namespaceURI === ns && el.localName === name || el.tagName === 'w:' + name);
  const paragraphs = elements(doc, 'p');
  return paragraphs.map(p => {
    const style = elements(p, 'pStyle')[0]?.getAttribute('w:val') || elements(p, 'pStyle')[0]?.getAttributeNS(ns, 'val') || '';
    const heading = /^heading([1-6])$/i.exec(style);
    const parts: string[] = [];
    for (const run of elements(p, 'r')) {
      let value = '';
      for (const child of Array.from(run.children)) {
        if (child.localName === 't') value += child.textContent || '';
        if (child.localName === 'tab') value += '\t';
        if (child.localName === 'br') value += '\n';
      }
      if (format === 'html') {
        value = escapeHtml(value).replace(/\n/g, '<br>');
        if (elements(run, 'b').length) value = '<strong>' + value + '</strong>';
        if (elements(run, 'i').length) value = '<em>' + value + '</em>';
      } else if (format === 'markdown') {
        value = value.replace(/([\\`*_{}\[\]<>#])/g, '\\$1');
        if (value.trim() && elements(run, 'b').length) value = '**' + value + '**';
        if (value.trim() && elements(run, 'i').length) value = '*' + value + '*';
      }
      parts.push(value);
    }
    const text = parts.join('');
    if (format === 'html') {
      const tag = heading ? 'h' + heading[1] : 'p';
      return '<' + tag + '>' + text + '</' + tag + '>';
    }
    if (format === 'markdown' && heading) return '#'.repeat(Number(heading[1])) + ' ' + text;
    return text;
  }).join(format === 'markdown' ? '\n\n' : '\n');
}
