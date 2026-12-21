'use client';

import React, { useState, useRef, useEffect, useCallback, useId } from 'react';
import { UniversalUploader, type ValidatedFile } from '@/components/uploader';
import { PrivacyBadge } from '@/components/tools/PrivacyBadge';
import {
  createZipArchive,
  extractZipArchive,
  extractEpubToText,
  type ExtractedZipEntry,
} from '@/lib/converters/archive/zip';
import { formatBytes } from '@/lib/utils';
import { Download, RefreshCw, AlertCircle, CheckCircle2, Loader2, Copy, Check } from 'lucide-react';

export type ArchiveUtilityMode = 'create-zip' | 'extract-archive' | 'epub-to-text';

export interface ArchiveUtilityClientProps {
  mode: ArchiveUtilityMode;
  title: string;
  description: string;
  limitsText: string;
}

export function ArchiveUtilityClient({
  mode,
  title,
  description,
  limitsText,
}: ArchiveUtilityClientProps) {
  const [uploaderKey, setUploaderKey] = useState(0);
  const [files, setFiles] = useState<File[]>([]);
  const [archiveName, setArchiveName] = useState('files');
  const [compression, setCompression] = useState(6);
  const [status, setStatus] = useState<'idle' | 'processing' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [zipResult, setZipResult] = useState<{
    name: string;
    size: number;
    blobUrl: string;
  } | null>(null);
  const [extracted, setExtracted] = useState<ExtractedZipEntry[]>([]);
  const [epubText, setEpubText] = useState('');

  const urlsRef = useRef<string[]>([]);
  const nameId = useId();
  const compId = useId();

  const cleanup = useCallback(() => {
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    urlsRef.current = [];
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const handleFilesChange = useCallback(
    (validated: ValidatedFile[]) => {
      cleanup();
      setZipResult(null);
      setExtracted([]);
      setEpubText('');
      setError(null);
      setStatus('idle');
      setMessage('');
      setFiles(validated.filter((v) => v.status === 'valid').map((v) => v.file));
    },
    [cleanup]
  );

  const handleReset = () => {
    cleanup();
    setFiles([]);
    setZipResult(null);
    setExtracted([]);
    setEpubText('');
    setError(null);
    setStatus('idle');
    setMessage('');
    setUploaderKey((k) => k + 1);
  };

  const handleProcess = async () => {
    if (!files.length) return;
    cleanup();
    setError(null);
    setZipResult(null);
    setExtracted([]);
    setEpubText('');
    setStatus('processing');

    try {
      if (mode === 'create-zip') {
        setMessage(`Compressing ${files.length} file(s) into ZIP...`);
        const res = await createZipArchive(files, `${archiveName || 'files'}.zip`, compression);
        urlsRef.current = [res.blobUrl];
        setZipResult({ name: res.name, size: res.size, blobUrl: res.blobUrl });
        setStatus('done');
        setMessage(`Done. Created ${res.name} with ${res.fileCount} file(s).`);
      } else if (mode === 'extract-archive') {
        setMessage('Validating and extracting ZIP entries locally...');
        const entries = await extractZipArchive(files[0], files[0].name);
        urlsRef.current = entries.map((e) => e.blobUrl);
        setExtracted(entries);
        setStatus('done');
        setMessage(`Done. Extracted ${entries.length} file(s) safely.`);
      } else {
        setMessage('Reading EPUB chapters locally...');
        const res = await extractEpubToText(files[0], files[0].name);
        urlsRef.current = [res.blobUrl];
        setZipResult({ name: res.name, size: res.size, blobUrl: res.blobUrl });
        setEpubText(res.text);
        setStatus('done');
        setMessage(`Done. Extracted text from ${res.chapters} chapter(s).`);
      }
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Operation failed.');
      setMessage('');
    }
  };

  const handleCopy = async () => {
    if (!epubText) return;
    await navigator.clipboard.writeText(epubText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <div className="text-center space-y-3">
        <div className="flex justify-center">
          <PrivacyBadge mode="client" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-text-primary">
          {title}
        </h1>
        <p className="text-base sm:text-lg text-text-muted max-w-2xl mx-auto">{description}</p>
        <p className="text-xs text-text-muted">{limitsText}</p>
      </div>

      <div className="rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6 shadow-sm space-y-6">
        <UniversalUploader
          key={uploaderKey}
          allowedExtensions={
            mode === 'extract-archive' ? ['zip'] : mode === 'epub-to-text' ? ['epub'] : undefined
          }
          maxFileBytes={mode === 'create-zip' ? 100 * 1024 * 1024 : 50 * 1024 * 1024}
          maxBatchCount={mode === 'create-zip' ? 50 : 1}
          multiple={mode === 'create-zip'}
          onFilesChange={handleFilesChange}
        />

        {mode === 'create-zip' && (
          <div className="grid gap-4 sm:grid-cols-2 rounded-xl border border-border-subtle bg-surface-muted/40 p-4">
            <label htmlFor={nameId} className="space-y-1 text-sm font-medium text-text-primary">
              <span>Output Archive Name</span>
              <input
                id={nameId}
                type="text"
                value={archiveName}
                onChange={(e) => setArchiveName(e.target.value)}
                placeholder="files"
                className="w-full min-h-10 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-text-primary"
              />
            </label>
            <label htmlFor={compId} className="space-y-1 text-sm font-medium text-text-primary">
              <span>Compression Level ({compression === 0 ? 'Store' : compression})</span>
              <input
                id={compId}
                type="range"
                min={0}
                max={9}
                step={1}
                value={compression}
                onChange={(e) => setCompression(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </label>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!files.length || status === 'processing'}
            onClick={handleProcess}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40"
          >
            {status === 'processing' && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'create-zip'
              ? 'Create ZIP'
              : mode === 'extract-archive'
              ? 'Extract ZIP'
              : 'Extract Text'}
          </button>

          {(files.length > 0 || zipResult || extracted.length > 0 || error) && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-sm font-semibold text-text-primary hover:bg-surface-muted"
            >
              <RefreshCw className="h-4 w-4" />
              Reset
            </button>
          )}
        </div>

        <div aria-live="polite" className="space-y-3">
          {message && (
            <p
              className={`flex items-center gap-2 text-sm font-medium ${
                status === 'done' ? 'text-emerald-700 dark:text-emerald-400' : 'text-text-muted'
              }`}
            >
              {status === 'done' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              {message}
            </p>
          )}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {zipResult && (
          <div className="space-y-4 border-t border-border-subtle pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-text-primary">{zipResult.name}</p>
                <p className="text-xs text-text-muted">{formatBytes(zipResult.size)}</p>
              </div>
              <div className="flex items-center gap-2">
                {epubText && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-semibold text-text-primary hover:bg-surface-muted"
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copied ? 'Copied' : 'Copy Text'}
                  </button>
                )}
                <a
                  href={zipResult.blobUrl}
                  download={zipResult.name}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-95 focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <Download className="h-4 w-4" />
                  Download
                </a>
              </div>
            </div>
            {epubText && (
              <textarea
                readOnly
                aria-label="Extracted EPUB text preview"
                value={epubText.slice(0, 12000)}
                rows={10}
                className="w-full rounded-xl border border-border-subtle bg-surface-muted/40 p-3 font-mono text-xs text-text-primary"
              />
            )}
          </div>
        )}

        {extracted.length > 0 && (
          <div className="space-y-3 border-t border-border-subtle pt-5">
            <h2 className="text-lg font-semibold text-text-primary">
              Extracted files ({extracted.length})
            </h2>
            <ul className="divide-y divide-border-subtle rounded-xl border border-border-subtle overflow-hidden">
              {extracted.map((entry) => (
                <li
                  key={entry.blobUrl}
                  className="flex flex-wrap items-center justify-between gap-3 bg-surface p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-text-primary">{entry.name}</p>
                    <p className="text-xs text-text-muted">{formatBytes(entry.size)}</p>
                  </div>
                  <a
                    href={entry.blobUrl}
                    download={entry.safeFilename}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-95 focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <Download className="h-4 w-4" />
                    Download
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
