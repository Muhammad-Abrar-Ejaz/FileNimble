'use client';

import React, { useState, useRef, useEffect, useCallback, useId } from 'react';
import { UniversalUploader, type ValidatedFile } from '@/components/uploader';
import { PrivacyBadge } from '@/components/tools/PrivacyBadge';
import {
  convertTxtToPdf,
  convertMarkdownToPdf,
  convertCsvToPdf,
  convertSvgToPdf,
  type ToPdfOutput,
} from '@/lib/converters/pdf/toPdf';
import type { ToPdfToolConfig } from '@/config/toPdfTools';
import { formatBytes } from '@/lib/utils';
import { Download, RefreshCw, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

export function ToPdfClient({ tool }: { tool: ToPdfToolConfig }) {
  const [uploaderKey, setUploaderKey] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [pageSize, setPageSize] = useState<'fit' | 'a4' | 'letter'>('a4');
  const [orientation, setOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [margin, setMargin] = useState(tool.slug === 'svg-to-pdf' ? 20 : 40);
  const [fontSize, setFontSize] = useState(11);
  const [scale, setScale] = useState(2);

  const [status, setStatus] = useState<'idle' | 'processing' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<ToPdfOutput | null>(null);

  const outputRef = useRef<ToPdfOutput | null>(null);
  const sizeId = useId();
  const orientId = useId();
  const marginId = useId();
  const fontId = useId();
  const scaleId = useId();

  const cleanup = useCallback(() => {
    if (outputRef.current) {
      URL.revokeObjectURL(outputRef.current.blobUrl);
      outputRef.current = null;
    }
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const handleFilesChange = useCallback(
    (validated: ValidatedFile[]) => {
      cleanup();
      setOutput(null);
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
    setOutput(null);
    setError(null);
    setStatus('idle');
    setMessage('');
    setUploaderKey((k) => k + 1);
  };

  const handleConvert = async () => {
    if (!file) return;
    cleanup();
    setError(null);
    setOutput(null);
    setStatus('processing');
    setMessage('Generating PDF locally in your browser...');

    try {
      let res: ToPdfOutput;
      if (tool.slug === 'svg-to-pdf') {
        res = await convertSvgToPdf(file, file.name, { pageSize, orientation, margin, scale });
      } else if (tool.slug === 'txt-to-pdf') {
        const text = await file.text();
        res = await convertTxtToPdf(text, file.name, {
          pageSize: pageSize === 'letter' ? 'letter' : 'a4',
          margin,
          fontSize,
        });
      } else if (tool.slug === 'markdown-to-pdf') {
        const text = await file.text();
        res = await convertMarkdownToPdf(text, file.name, {
          pageSize: pageSize === 'letter' ? 'letter' : 'a4',
          margin,
        });
      } else {
        const text = await file.text();
        res = await convertCsvToPdf(text, file.name, {
          pageSize: pageSize === 'letter' ? 'letter' : 'a4',
          orientation: orientation === 'auto' ? undefined : orientation,
          margin,
        });
      }
      outputRef.current = res;
      setOutput(res);
      setStatus('done');
      const note =
        res.replacedChars > 0
          ? ` (${res.replacedChars} unsupported character(s) replaced with "?")`
          : '';
      setMessage(`Done. Generated ${res.pageCount}-page PDF${note}.`);
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'PDF generation failed.');
      setMessage('');
    }
  };

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <div className="text-center space-y-3">
        <div className="flex justify-center">
          <PrivacyBadge mode="client" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-text-primary">
          {tool.title}
        </h1>
        <p className="text-base sm:text-lg text-text-muted max-w-2xl mx-auto">{tool.description}</p>
        <p className="text-xs text-text-muted">{tool.limitsText}</p>
      </div>

      <div className="rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6 shadow-sm space-y-6">
        <UniversalUploader
          key={uploaderKey}
          allowedExtensions={tool.acceptExtensions}
          maxFileBytes={tool.maxFileBytes}
          maxBatchCount={1}
          multiple={false}
          onFilesChange={handleFilesChange}
        />

        <div className="grid gap-4 sm:grid-cols-3 rounded-xl border border-border-subtle bg-surface-muted/40 p-4">
          <label htmlFor={sizeId} className="space-y-1 text-sm font-medium text-text-primary">
            <span>Page Size</span>
            <select
              id={sizeId}
              value={pageSize}
              onChange={(e) => setPageSize(e.target.value as 'fit' | 'a4' | 'letter')}
              className="w-full min-h-10 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-text-primary"
            >
              {tool.slug === 'svg-to-pdf' && <option value="fit">Fit to image</option>}
              <option value="a4">A4</option>
              <option value="letter">US Letter</option>
            </select>
          </label>

          {(tool.slug === 'svg-to-pdf' || tool.slug === 'csv-to-pdf') && (
            <label htmlFor={orientId} className="space-y-1 text-sm font-medium text-text-primary">
              <span>Orientation</span>
              <select
                id={orientId}
                value={orientation}
                onChange={(e) =>
                  setOrientation(e.target.value as 'auto' | 'portrait' | 'landscape')
                }
                className="w-full min-h-10 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-text-primary"
              >
                <option value="auto">Auto</option>
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </label>
          )}

          <label htmlFor={marginId} className="space-y-1 text-sm font-medium text-text-primary">
            <span>Margin ({margin} pt)</span>
            <input
              id={marginId}
              type="range"
              min={tool.slug === 'svg-to-pdf' ? 0 : 20}
              max={72}
              step={4}
              value={margin}
              onChange={(e) => setMargin(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </label>

          {tool.slug === 'txt-to-pdf' && (
            <label htmlFor={fontId} className="space-y-1 text-sm font-medium text-text-primary">
              <span>Font Size ({fontSize} pt)</span>
              <input
                id={fontId}
                type="range"
                min={8}
                max={20}
                step={1}
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </label>
          )}

          {tool.slug === 'svg-to-pdf' && (
            <label htmlFor={scaleId} className="space-y-1 text-sm font-medium text-text-primary">
              <span>Raster Scale ({scale}x)</span>
              <input
                id={scaleId}
                type="range"
                min={1}
                max={4}
                step={0.5}
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!file || status === 'processing'}
            onClick={handleConvert}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40"
          >
            {status === 'processing' && <Loader2 className="h-4 w-4 animate-spin" />}
            Convert to PDF
          </button>
          {(file || output || error) && (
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

        {output && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-5">
            <div>
              <p className="text-sm font-semibold text-text-primary">{output.name}</p>
              <p className="text-xs text-text-muted">
                {formatBytes(output.size)} · {output.pageCount} page{output.pageCount > 1 ? 's' : ''}
              </p>
            </div>
            <a
              href={output.blobUrl}
              download={output.name}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-95 focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Download className="h-4 w-4" />
              Download PDF
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
