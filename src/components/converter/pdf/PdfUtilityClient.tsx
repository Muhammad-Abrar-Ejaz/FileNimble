'use client';

import React, { useState, useRef, useEffect, useCallback, useId } from 'react';
import { UniversalUploader, type ValidatedFile } from '@/components/uploader';
import { PrivacyBadge } from '@/components/tools/PrivacyBadge';
import { removePdfMetadata, flattenPdf } from '@/lib/converters/pdf/utilities';
import { renderPdfPages } from '@/lib/converters/pdf/render';
import { createBatchZip, revokeConvertedUrls } from '@/lib/converters/image/batch';
import type { ConvertedImageResult } from '@/lib/converters/image/types';
import { formatBytes } from '@/lib/utils';
import { Download, Archive, RefreshCw, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

export type PdfUtilityMode = 'remove-pdf-metadata' | 'flatten-pdf' | 'pdf-to-webp';

export interface PdfUtilityClientProps {
  mode: PdfUtilityMode;
  title: string;
  description: string;
  limitsText: string;
}

export function PdfUtilityClient({
  mode,
  title,
  description,
  limitsText,
}: PdfUtilityClientProps) {
  const [uploaderKey, setUploaderKey] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [dpi, setDpi] = useState(144);
  const [quality, setQuality] = useState(0.85);
  const [pageRange, setPageRange] = useState('');
  const [status, setStatus] = useState<'idle' | 'processing' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ConvertedImageResult[]>([]);
  const [isZipping, setIsZipping] = useState(false);

  const resultsRef = useRef<ConvertedImageResult[]>([]);
  const zipUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const dpiId = useId();
  const qualityId = useId();
  const pagesId = useId();

  const cleanup = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    revokeConvertedUrls(resultsRef.current, [zipUrlRef.current]);
    resultsRef.current = [];
    zipUrlRef.current = null;
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const handleFilesChange = useCallback(
    (validated: ValidatedFile[]) => {
      cleanup();
      setResults([]);
      setError(null);
      setStatus('idle');
      setMessage('');
      const ok = validated.find((v) => v.status === 'valid');
      setFile(ok ? ok.file : null);
    },
    [cleanup]
  );

  const handleReset = () => {
    cleanup();
    setFile(null);
    setResults([]);
    setError(null);
    setStatus('idle');
    setMessage('');
    setUploaderKey((k) => k + 1);
  };

  const handleProcess = async () => {
    if (!file) return;
    cleanup();
    setError(null);
    setResults([]);
    setStatus('processing');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      if (mode === 'remove-pdf-metadata') {
        setMessage('Stripping PDF metadata locally...');
        const { output, removedKeys } = await removePdfMetadata(file);
        const blob = new Blob([output.bytes], { type: output.mimeType });
        const item: ConvertedImageResult = {
          name: output.name,
          size: blob.size,
          blob,
          blobUrl: URL.createObjectURL(blob),
          mimeType: output.mimeType,
          originalName: file.name,
          originalSize: file.size,
        };
        resultsRef.current = [item];
        setResults([item]);
        setStatus('done');
        setMessage(
          removedKeys.length > 0
            ? `Done. Removed ${removedKeys.length} metadata field(s): ${removedKeys.join(', ')}.`
            : 'Done. No Info or XMP metadata fields were found; saved a clean copy.'
        );
      } else if (mode === 'flatten-pdf') {
        setMessage('Flattening interactive form fields locally...');
        const { output, flattenedFields } = await flattenPdf(file);
        const blob = new Blob([output.bytes], { type: output.mimeType });
        const item: ConvertedImageResult = {
          name: output.name,
          size: blob.size,
          blob,
          blobUrl: URL.createObjectURL(blob),
          mimeType: output.mimeType,
          originalName: file.name,
          originalSize: file.size,
        };
        resultsRef.current = [item];
        setResults([item]);
        setStatus('done');
        setMessage(
          flattenedFields > 0
            ? `Done. Flattened ${flattenedFields} form field(s) into static PDF content.`
            : 'Done. No interactive form fields were found; saved a clean copy.'
        );
      } else {
        setMessage('Rendering PDF pages to WebP locally...');
        const { PDFDocument } = await import('pdf-lib');
        const loaded = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()), {
          ignoreEncryption: false,
        });
        const totalPages = loaded.getPageCount();
        let targetPages: number[] = [];
        if (pageRange.trim()) {
          const { parsePages } = await import('@/lib/converters/pdf/pages');
          targetPages = parsePages(pageRange, totalPages);
        } else {
          const count = Math.min(totalPages, 40);
          targetPages = Array.from({ length: count }, (_, i) => i);
        }
        const outputs = await renderPdfPages(
          file,
          targetPages,
          'webp',
          dpi,
          quality,
          controller.signal,
          (done, total) => setMessage(`Rendered ${done} of ${total} page(s) to WebP...`)
        );
        const items: ConvertedImageResult[] = outputs.map((o) => {
          const blob = new Blob([o.bytes], { type: o.mimeType });
          return {
            name: o.name,
            size: blob.size,
            blob,
            blobUrl: URL.createObjectURL(blob),
            mimeType: o.mimeType,
            originalName: file.name,
            originalSize: file.size,
          };
        });
        resultsRef.current = items;
        setResults(items);
        setStatus('done');
        setMessage(`Done. Rendered ${items.length} WebP page image(s).`);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setStatus('idle');
        setMessage('Cancelled.');
        return;
      }
      setStatus('error');
      setError(err instanceof Error ? err.message : 'PDF operation failed.');
      setMessage('');
    } finally {
      abortRef.current = null;
    }
  };

  const handleDownloadZip = async () => {
    if (results.length < 2) return;
    setIsZipping(true);
    try {
      const zipResult = await createBatchZip(results);
      if (zipUrlRef.current) URL.revokeObjectURL(zipUrlRef.current);
      zipUrlRef.current = zipResult.blobUrl;
      const a = document.createElement('a');
      a.href = zipResult.blobUrl;
      a.download = `${mode}-results.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create ZIP archive.');
    } finally {
      setIsZipping(false);
    }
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
          allowedExtensions={['pdf']}
          maxFileBytes={25 * 1024 * 1024}
          maxBatchCount={1}
          multiple={false}
          onFilesChange={handleFilesChange}
        />

        {mode === 'pdf-to-webp' && (
          <div className="grid gap-4 sm:grid-cols-3 rounded-xl border border-border-subtle bg-surface-muted/40 p-4">
            <label htmlFor={pagesId} className="space-y-1 text-sm font-medium text-text-primary">
              <span>Pages (optional, e.g. 1-3, 5)</span>
              <input
                id={pagesId}
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                placeholder="All (max 40)"
                className="w-full min-h-10 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-text-primary"
              />
            </label>
            <label htmlFor={dpiId} className="space-y-1 text-sm font-medium text-text-primary">
              <span>Resolution (DPI)</span>
              <select
                id={dpiId}
                value={dpi}
                onChange={(e) => setDpi(Number(e.target.value))}
                className="w-full min-h-10 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-text-primary"
              >
                <option value={72}>72 DPI (compact)</option>
                <option value={144}>144 DPI (crisp)</option>
              </select>
            </label>
            <label htmlFor={qualityId} className="space-y-1 text-sm font-medium text-text-primary">
              <span>WebP Quality ({Math.round(quality * 100)}%)</span>
              <input
                id={qualityId}
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </label>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!file || status === 'processing'}
            onClick={handleProcess}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40"
          >
            {status === 'processing' && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'remove-pdf-metadata'
              ? 'Remove Metadata'
              : mode === 'flatten-pdf'
              ? 'Flatten PDF'
              : 'Convert PDF to WebP'}
          </button>

          {status === 'processing' && (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-sm font-semibold text-text-primary hover:bg-surface-muted"
            >
              Cancel
            </button>
          )}

          {(file || results.length > 0 || error) && status !== 'processing' && (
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

        {results.length > 0 && (
          <div className="space-y-4 border-t border-border-subtle pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-text-primary">
                Ready to download ({results.length})
              </h2>
              {results.length > 1 && (
                <button
                  type="button"
                  disabled={isZipping}
                  onClick={handleDownloadZip}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-semibold text-text-primary hover:bg-surface-muted disabled:opacity-50"
                >
                  <Archive className="h-4 w-4" />
                  {isZipping ? 'Creating ZIP...' : 'Download All as ZIP'}
                </button>
              )}
            </div>
            <ul className="divide-y divide-border-subtle rounded-xl border border-border-subtle overflow-hidden">
              {results.map((item) => (
                <li
                  key={item.blobUrl}
                  className="flex flex-wrap items-center justify-between gap-3 bg-surface p-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-text-primary">{item.name}</p>
                    <p className="text-xs text-text-muted">{formatBytes(item.size)}</p>
                  </div>
                  <a
                    href={item.blobUrl}
                    download={item.name}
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
