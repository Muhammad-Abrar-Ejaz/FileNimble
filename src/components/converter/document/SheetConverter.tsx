'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { UniversalUploader, type ValidatedFile } from '@/components/uploader';
import { PrivacyBadge } from '@/components/tools/PrivacyBadge';
import { tableToXlsx, xlsxToTable } from '@/lib/converters/data/spreadsheet';

export type SheetMode = 'csv-to-xlsx' | 'json-to-xlsx' | 'xlsx-to-csv' | 'xlsx-to-json';
export function SheetConverter({ mode }: { mode: SheetMode }) {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef('');
  const [input, , output] = mode.split('-');
  const clear = useCallback(() => { if (ref.current) URL.revokeObjectURL(ref.current); ref.current = ''; setUrl(''); }, []);
  useEffect(() => () => { if (ref.current) URL.revokeObjectURL(ref.current); }, []);
  const change = useCallback((files: ValidatedFile[]) => { clear(); setError(''); setFile(files.find(f => f.status === 'valid')?.file || null); }, [clear]);
  const run = async () => {
    if (!file) return;
    clear(); setBusy(true); setError('');
    try {
      const blob = input === 'xlsx' ? new Blob([await xlsxToTable(file, output as 'csv' | 'json')], {type:'text/plain;charset=utf-8'}) : await tableToXlsx(file, input as 'csv' | 'json');
      ref.current = URL.createObjectURL(blob); setUrl(ref.current);
    } catch (e) { setError(e instanceof Error ? e.message : 'Conversion failed.'); }
    finally { setBusy(false); }
  };
  return <section className="mx-auto max-w-4xl space-y-6">
    <div className="text-center space-y-3"><div className="flex justify-center"><PrivacyBadge mode="client" /></div>
      <h1 className="text-3xl font-bold">{input.toUpperCase()} to {output.toUpperCase()}</h1>
      <p className="text-text-muted">Convert tabular data locally up to 10 MiB. XLSX exports use the first worksheet and cached cell values. Formulas are not evaluated.</p>
    </div>
    <div className="space-y-5 rounded-2xl border border-border-subtle bg-surface p-6">
      <UniversalUploader allowedExtensions={[input]} maxFileBytes={10485760} maxBatchCount={1} multiple={false} disabled={busy} onFilesChange={change} />
      <button type="button" disabled={!file || busy} onClick={run} className="rounded-xl bg-primary px-5 py-3 text-white disabled:opacity-50">{busy ? 'Converting…' : 'Convert file'}</button>
      {error && <p role="alert">{error}</p>}
      {url && <a className="block font-semibold text-primary" href={url} download={'converted.' + output}>Download {output}</a>}
    </div>
  </section>;
}
