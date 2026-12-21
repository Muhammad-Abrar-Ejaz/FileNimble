import { PDFDocument, PDFName, PDFDict, PDFArray, type PDFObject, PDFRawStream } from 'pdf-lib';
import { sanitizeFilename } from '@/lib/utils';
import { isFilenameSafe } from '@/lib/validation';
import { PDF_LIMITS, type PdfOutput } from './types';

const DISALLOWED_ACTIONS = ['/JavaScript', '/Launch', '/SubmitForm', '/ImportData', '/GoToR'];
const DISALLOWED_TYPES = ['/EmbeddedFile', '/Filespec', '/Sig'];

function validatePdfFile(file: File): void {
  if (!isFilenameSafe(file.name) || !/\.pdf$/i.test(file.name)) {
    throw new Error('Choose a PDF with a safe .pdf filename.');
  }
  if (file.type && file.type !== 'application/pdf') {
    throw new Error('The file MIME type must be application/pdf or unspecified.');
  }
  if (!file.size || file.size > PDF_LIMITS.fileBytes) {
    throw new Error('Each PDF must be non-empty and at most 25 MiB.');
  }
}

async function loadSafePdf(file: File, allowAcroForm: boolean): Promise<PDFDocument> {
  validatePdfFile(file);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== '%PDF-') {
    throw new Error('The file does not have a valid %PDF- header.');
  }
  if (!new TextDecoder().decode(bytes.subarray(-1024)).includes('%%EOF')) {
    throw new Error('The PDF is truncated or missing its end marker.');
  }

  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true });
  } catch (error) {
    if (error instanceof Error && /encrypt|password/i.test(error.message)) {
      throw new Error(
        'Encrypted or password-protected PDFs are not supported. Export an unencrypted copy first.'
      );
    }
    throw new Error('This PDF is malformed or unsupported.');
  }

  if (doc.isEncrypted) {
    throw new Error('Encrypted PDFs are not supported.');
  }
  const pageCount = doc.getPageCount();
  if (pageCount < 1 || pageCount > PDF_LIMITS.pages) {
    throw new Error(`PDFs must contain 1–${PDF_LIMITS.pages} pages.`);
  }
  if (!allowAcroForm && doc.catalog.has(PDFName.of('AcroForm'))) {
    throw new Error('Interactive forms are not supported here. Flatten the PDF first.');
  }
  if (doc.catalog.has(PDFName.of('Collection'))) {
    throw new Error('PDF portfolios are not supported.');
  }

  const objects = doc.context.enumerateIndirectObjects();
  if (objects.length > 50_000) {
    throw new Error('This PDF has too many internal objects.');
  }
  const pending = objects.map(([, o]) => o);
  const visited = new Set<PDFObject>();
  while (pending.length) {
    const value = pending.pop()!;
    if (visited.has(value)) continue;
    visited.add(value);
    if (visited.size > 150_000) {
      throw new Error('This PDF is too complex for browser processing.');
    }
    const obj = value instanceof PDFRawStream ? value.dict : value;
    if (obj instanceof PDFArray) pending.push(...obj.asArray());
    if (!(obj instanceof PDFDict)) continue;
    for (const [, child] of obj.entries()) pending.push(child);
    if (
      obj.has(PDFName.of('JS')) ||
      obj.has(PDFName.of('AA')) ||
      obj.has(PDFName.of('OpenAction')) ||
      DISALLOWED_ACTIONS.includes(obj.get(PDFName.of('S'))?.toString() || '') ||
      DISALLOWED_TYPES.includes(obj.get(PDFName.of('Type'))?.toString() || '')
    ) {
      throw new Error(
        'PDFs with scripts, embedded files, signatures, or automatic actions are unsupported.'
      );
    }
  }
  return doc;
}

function makeOutput(bytes: Uint8Array, originalName: string, suffix: string): PdfOutput {
  const base = sanitizeFilename(originalName.replace(/\.pdf$/i, '')).slice(0, 150) || 'document';
  const exact = new Uint8Array(bytes.byteLength);
  exact.set(bytes);
  return {
    name: `${base}-${suffix}.pdf`,
    bytes: exact,
    mimeType: 'application/pdf',
  };
}

/**
 * Strips document Info metadata fields and catalog XMP Metadata stream.
 */
export async function removePdfMetadata(file: File): Promise<{ output: PdfOutput; removedKeys: string[] }> {
  const doc = await loadSafePdf(file, false);
  const removedKeys: string[] = [];

  const infoRef = doc.context.trailerInfo.Info;
  if (infoRef) {
    const infoDict = doc.context.lookupMaybe(infoRef, PDFDict);
    if (infoDict) {
      for (const key of infoDict.keys()) {
        removedKeys.push(key.decodeText());
      }
    }
    doc.context.trailerInfo.Info = undefined;
  }

  if (doc.catalog.has(PDFName.of('Metadata'))) {
    doc.catalog.delete(PDFName.of('Metadata'));
    removedKeys.push('XMP Metadata');
  }

  const saved = await doc.save({ updateFieldAppearances: false });
  return {
    output: makeOutput(saved, file.name, 'no-metadata'),
    removedKeys,
  };
}

/**
 * Flattens interactive AcroForm fields into static page content.
 */
export async function flattenPdf(file: File): Promise<{ output: PdfOutput; flattenedFields: number }> {
  const doc = await loadSafePdf(file, true);
  let flattenedFields = 0;

  if (doc.catalog.has(PDFName.of('AcroForm'))) {
    const form = doc.getForm();
    const fields = form.getFields();
    flattenedFields = fields.length;
    if (fields.length > 0) {
      form.flatten();
    }
  }

  const saved = await doc.save({ updateFieldAppearances: false });
  return {
    output: makeOutput(saved, file.name, 'flattened'),
    flattenedFields,
  };
}
