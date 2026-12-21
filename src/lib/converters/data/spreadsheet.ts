import JSZip from 'jszip';
import { parseCsv } from './csv';

const esc = (s: string) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

export async function tableToXlsx(file: File, format: 'csv' | 'json'): Promise<Blob> {
  if (!file.size || file.size > 10 * 1024 * 1024) throw new Error('Choose a file up to 10 MiB.');
  const text = await file.text();
  let rows: string[][];
  if (format === 'csv') rows = parseCsv(text);
  else {
    const data: unknown = JSON.parse(text);
    if (!Array.isArray(data) || data.some(r => !r || typeof r !== 'object' || Array.isArray(r))) throw new Error('Use a JSON array of objects.');
    const keys = [...new Set(data.flatMap(r => Object.keys(r)))];
    rows = [keys, ...data.map(r => keys.map(k => typeof r[k] === 'object' ? JSON.stringify(r[k]) : String(r[k] ?? '')))];
  }
  if (rows.length > 50000 || rows.some(r => r.length > 1000)) throw new Error('Table exceeds 50,000 rows or 1,000 columns.');
  const zip = new JSZip();
  zip.file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
  zip.file('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  zip.file('xl/workbook.xml','<workbook xmlns="' + ns + '" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Data" sheetId="1" r:id="rId1"/></sheets></workbook>');
  zip.file('xl/_rels/workbook.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>');
  const col = (i: number): string => i < 26 ? String.fromCharCode(65+i) : col(Math.floor(i/26)-1) + String.fromCharCode(65+i%26);
  const body = rows.map((r,i) => '<row r="' + (i+1) + '">' + r.map((v,j) => '<c r="' + col(j) + (i+1) + '" t="inlineStr"><is><t xml:space="preserve">' + esc(v ?? '') + '</t></is></c>').join('') + '</row>').join('');
  zip.file('xl/worksheets/sheet1.xml','<worksheet xmlns="' + ns + '"><sheetData>' + body + '</sheetData></worksheet>');
  return zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}

export async function xlsxToTable(file: File, format: 'csv' | 'json'): Promise<string> {
  if (!file.size || file.size > 10 * 1024 * 1024) throw new Error('Choose a workbook up to 10 MiB.');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const read = async (path: string) => {
    const entry = zip.file(path);
    if (!entry) throw new Error('Workbook is missing ' + path);
    const xml = await entry.async('string');
    if (xml.length > 20 * 1024 * 1024) throw new Error('Workbook content exceeds the supported size.');
    const doc = new DOMParser().parseFromString(xml,'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('Invalid workbook XML.');
    return doc;
  };
  const shared = zip.file('xl/sharedStrings.xml') ? Array.from((await read('xl/sharedStrings.xml')).getElementsByTagName('si')).map(n => n.textContent || '') : [];
  const sheet = await read('xl/worksheets/sheet1.xml');
  const rows: string[][] = [];
  for (const row of Array.from(sheet.getElementsByTagName('row'))) {
    if (rows.length >= 50000) throw new Error('Too many rows.');
    const values: string[] = [];
    for (const cell of Array.from(row.getElementsByTagName('c'))) {
      const ref = /^([A-Z]+)/.exec(cell.getAttribute('r') || '')?.[1];
      if (!ref) continue;
      let index = 0;
      for (const c of ref) index = index * 26 + c.charCodeAt(0) - 64;
      if (index > 1000) throw new Error('Too many columns.');
      const value = cell.getElementsByTagName('v')[0]?.textContent || '';
      const type = cell.getAttribute('t');
      values[index-1] = type === 's' ? shared[Number(value)] || '' : type === 'inlineStr' ? cell.getElementsByTagName('is')[0]?.textContent || '' : value;
    }
    rows.push(Array.from(values, v => v || ''));
  }
  if (format === 'json') {
    const headers = rows.shift() || [];
    return JSON.stringify(rows.map(row => Object.fromEntries(headers.map((h,i) => [h || 'column' + (i+1),row[i] || '']))),null,2);
  }
  return rows.map(row => row.map(v => '"' + (/^[=+\-@\t\r]/.test(v) ? "'" + v : v).replace(/"/g,'""') + '"').join(',')).join('\r\n');
}
