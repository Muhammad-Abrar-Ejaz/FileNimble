import { describe, expect, it } from 'vitest';
import { PDFDocument, PDFName } from 'pdf-lib';
import { removePdfMetadata, flattenPdf } from './utilities';

function bytesToFile(bytes: Uint8Array, name: string): File {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new File([copy], name, { type: 'application/pdf' });
}

describe('PDF utilities', () => {
  it('removes Info metadata fields and XMP Metadata stream', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([200, 200]);
    doc.setTitle('Secret Title');
    doc.setAuthor('Jane Doe');
    doc.setSubject('Confidential');
    const saved = await doc.save();

    const { output, removedKeys } = await removePdfMetadata(bytesToFile(saved, 'report.pdf'));
    expect(output.name).toBe('report-no-metadata.pdf');
    expect(removedKeys.length).toBeGreaterThan(0);

    const cleaned = await PDFDocument.load(output.bytes);
    expect(cleaned.getTitle()).toBeUndefined();
    expect(cleaned.getAuthor()).toBeUndefined();
    expect(cleaned.catalog.has(PDFName.of('Metadata'))).toBe(false);
  });

  it('flattens interactive AcroForm fields', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([300, 200]);
    const form = doc.getForm();
    const field = form.createTextField('username');
    field.setText('Alice');
    field.addToPage(page, { x: 20, y: 120, width: 150, height: 24 });
    const saved = await doc.save();

    const { output, flattenedFields } = await flattenPdf(bytesToFile(saved, 'form.pdf'));
    expect(output.name).toBe('form-flattened.pdf');
    expect(flattenedFields).toBe(1);

    const result = await PDFDocument.load(output.bytes);
    expect(result.getForm().getFields()).toHaveLength(0);
  });

  it('rejects non-PDF and corrupt headers', async () => {
    const fake = new File([new TextEncoder().encode('not a pdf')], 'bad.pdf', {
      type: 'application/pdf',
    });
    await expect(removePdfMetadata(fake)).rejects.toThrow(/%PDF-/i);
    await expect(flattenPdf(fake)).rejects.toThrow(/%PDF-/i);
  });
});
