'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { UniversalUploader, type ValidatedFile } from '@/components/uploader';
import { PrivacyBadge } from '@/components/tools/PrivacyBadge';
import { convertDocx, type DocxFormat } from '@/lib/converters/data/docx';
import { markdownToDocx } from '@/lib/converters/data/markdownDocx';

export type WordMode = 'docx-to-text' | 'docx-to-html' | 'docx-to-markdown' | 'markdown-to-docx';
const labels: Record<WordMode, string> = {
  'docx-to-text': 'DOCX to Text', 'docx-to-html': 'DOCX to HTML',
  'docx-to-markdown': 'DOCX to Markdown', 'markdown-to-docx': 'Markdown to DOCX',
};

export function WordConverter({ mode }: { mode: WordMode }) {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const urlRef = useRef('');
  const clear = useCallback(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = '';
    setResult(null);
  }, []);
  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);
  const change = useCallback((files: ValidatedFile[]) => {
    clear(); setError(''); setFile(files.find(f => f.status === 'valid')?.file || null);
  }, [clear]);
  const run = async () => {
    if (!file) return;
    clear(); setError(''); setBusy(true);
    try {
      const format = mode === 'docx-to-text' ? 'text' : mode === 'docx-to-html' ? 'html' : 'markdown';
      const ext = mode === 'markdown-to-docx' ? 'docx' : format === 'text' ? 'txt' : format === 'html' ? 'html' : 'md';
      const blob = mode === 'markdown-to-docx' ? await markdownToDocx(file) :
        new Blob([await convertDocx(file, format as DocxFormat)], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      urlRef.current = url;
      setResult({ url, name: file.name.replace(/\.[^.]+$/, '') + '.' + ext });
    } catch (e) { setError(e instanceof Error ? e.message : 'Conversion failed.'); }
    finally { setBusy(false); }
  };
  return <section className="mx-auto max-w-4xl space-y-6">
    <div className="space-y-3 text-center"><div className="flex justify-center"><PrivacyBadge mode="client" /></div>
      <h1 className="text-3xl font-bold text-text-primary">{labels[mode]}</h1>
      <p className="text-text-muted">Convert text and basic document structure in your browser. Complex formatting and embedded media are not preserved. Maximum 10 MiB.</p>
    </div>
    <div className="space-y-5 rounded-2xl border border-border-subtle bg-surface p-6">
      <UniversalUploader allowedExtensions={mode === 'markdown-to-docx' ? ['md', 'markdown'] : ['docx']} maxFileBytes={10485760} maxBatchCount={1} multiple={false} disabled={busy} onFilesChange={change} />
      <button type="button" disabled={!file || busy} onClick={run} className="rounded-xl bg-primary px-5 py-3 font-semibold text-white disabled:opacity-50">{busy ? 'Converting…' : 'Convert file'}</button>
      {error && <p role="alert">{error}</p>}
      {result && <a className="block font-semibold text-primary" href={result.url} download={result.name}>Download {result.name}</a>}
    </div>
  </section>;
}
