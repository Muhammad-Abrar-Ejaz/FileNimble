'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { UniversalUploader, type ValidatedFile } from '@/components/uploader';
import { PrivacyBadge } from '@/components/tools/PrivacyBadge';
import { extractPdfText, type PdfTextFormat } from '@/lib/converters/pdf/text';

export function PdfTextConverter({ format }: { format: PdfTextFormat }) {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef('');
  const clear = useCallback(() => { if (ref.current) URL.revokeObjectURL(ref.current); ref.current = ''; setUrl(''); }, []);
  useEffect(() => () => { if (ref.current) URL.revokeObjectURL(ref.current); }, []);
  const change = useCallback((files: ValidatedFile[]) => { clear(); setError(''); setFile(files.find(f => f.status === 'valid')?.file || null); }, [clear]);
  const run = async () => {
    if (!file) return;
    clear(); setBusy(true); setError('');
    try {
      const result = await extractPdfText(file, format);
      const next = URL.createObjectURL(new Blob([result], {type:'text/plain;charset=utf-8'}));
      ref.current = next; setUrl(next);
    } catch (e) { setError(e instanceof Error ? e.message : 'Conversion failed.'); }
    finally { setBusy(false); }
  };
  const ext = format === 'text' ? 'txt' : format === 'markdown' ? 'md' : format;
  return <section className="mx-auto max-w-4xl space-y-6">
    <div className="text-center space-y-3"><div className="flex justify-center"><PrivacyBadge mode="client" /></div>
      <h1 className="text-3xl font-bold">PDF to {format.toUpperCase()}</h1>
      <p className="text-text-muted">Extract selectable text locally, up to 200 pages and 25 MiB. CSV contains one text column per line. Scans require OCR.</p>
    </div>
    <div className="space-y-5 rounded-2xl border border-border-subtle bg-surface p-6">
      <UniversalUploader allowedExtensions={['pdf']} maxFileBytes={26214400} maxBatchCount={1} multiple={false} disabled={busy} onFilesChange={change} />
      <button type="button" disabled={!file || busy} onClick={run} className="rounded-xl bg-primary px-5 py-3 text-white disabled:opacity-50">{busy ? 'Converting…' : 'Extract text'}</button>
      {error && <p role="alert">{error}</p>}
      {url && <a className="block font-semibold text-primary" href={url} download={(file?.name.replace(/\.pdf$/i, '') || 'document') + '.' + ext}>Download {ext}</a>}
    </div>
  </section>;
}
