'use client';

import React, { useState, useRef, useEffect, useCallback, useId } from 'react';
import { UniversalUploader, type ValidatedFile } from '@/components/uploader';
import { PrivacyBadge } from '@/components/tools/PrivacyBadge';
import {
  convertSvgToRaster,
  convertIcoToPng,
  convertPngToIco,
  rotateImageFile,
  watermarkImageFile,
  stripImageMetadata,
  createBatchZip,
  revokeConvertedUrls,
  ICO_ALLOWED_SIZES,
  type ConvertedImageResult,
  type ImageRotateAngle,
  type WatermarkPosition,
} from '@/lib/converters/image';
import { formatBytes } from '@/lib/utils';
import { Download, Archive, RefreshCw, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

export type ImageUtilityMode =
  | 'svg-to-png'
  | 'svg-to-jpg'
  | 'ico-to-png'
  | 'png-to-ico'
  | 'image-rotate'
  | 'image-watermark'
  | 'remove-image-metadata';

export interface ImageUtilityClientProps {
  mode: ImageUtilityMode;
  title: string;
  description: string;
  limitsText: string;
}

const MODE_CONFIG: Record<
  ImageUtilityMode,
  { acceptExtensions: string[]; maxFileBytes: number; maxFiles: number; actionLabel: string }
> = {
  'svg-to-png': {
    acceptExtensions: ['svg'],
    maxFileBytes: 5 * 1024 * 1024,
    maxFiles: 10,
    actionLabel: 'Convert SVG to PNG',
  },
  'svg-to-jpg': {
    acceptExtensions: ['svg'],
    maxFileBytes: 5 * 1024 * 1024,
    maxFiles: 10,
    actionLabel: 'Convert SVG to JPG',
  },
  'ico-to-png': {
    acceptExtensions: ['ico'],
    maxFileBytes: 10 * 1024 * 1024,
    maxFiles: 10,
    actionLabel: 'Convert ICO to PNG',
  },
  'png-to-ico': {
    acceptExtensions: ['png', 'jpg', 'jpeg', 'webp'],
    maxFileBytes: 25 * 1024 * 1024,
    maxFiles: 1,
    actionLabel: 'Generate ICO File',
  },
  'image-rotate': {
    acceptExtensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif'],
    maxFileBytes: 50 * 1024 * 1024,
    maxFiles: 10,
    actionLabel: 'Apply Rotation / Flip',
  },
  'image-watermark': {
    acceptExtensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif'],
    maxFileBytes: 50 * 1024 * 1024,
    maxFiles: 10,
    actionLabel: 'Add Watermark',
  },
  'remove-image-metadata': {
    acceptExtensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif'],
    maxFileBytes: 50 * 1024 * 1024,
    maxFiles: 10,
    actionLabel: 'Remove Metadata',
  },
};

export function ImageUtilityClient({
  mode,
  title,
  description,
  limitsText,
}: ImageUtilityClientProps) {
  const cfg = MODE_CONFIG[mode];
  const [uploaderKey, setUploaderKey] = useState(0);
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<'idle' | 'processing' | 'done' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ConvertedImageResult[]>([]);
  const [failed, setFailed] = useState<Array<{ name: string; error: string }>>([]);
  const [isZipping, setIsZipping] = useState(false);

  // Mode-specific options
  const [scale, setScale] = useState(1);
  const [quality, setQuality] = useState(0.9);
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [extractAllIco, setExtractAllIco] = useState(false);
  const [icoSizes, setIcoSizes] = useState<number[]>([16, 32, 48, 256]);
  const [angle, setAngle] = useState<ImageRotateAngle>(90);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [outputFormat, setOutputFormat] = useState<'auto' | 'png' | 'jpg' | 'webp'>('auto');
  const [watermarkText, setWatermarkText] = useState('SAMPLE');
  const [watermarkPos, setWatermarkPos] = useState<WatermarkPosition>('bottom-right');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.5);
  const [watermarkColor, setWatermarkColor] = useState('#FFFFFF');

  const resultsRef = useRef<ConvertedImageResult[]>([]);
  const zipUrlRef = useRef<string | null>(null);
  const runIdRef = useRef(0);

  const scaleId = useId();
  const qualityId = useId();
  const bgId = useId();
  const wmTextId = useId();
  const wmPosId = useId();
  const wmOpacityId = useId();
  const wmColorId = useId();
  const formatId = useId();

  const cleanupUrls = useCallback(() => {
    revokeConvertedUrls(resultsRef.current, [zipUrlRef.current]);
    resultsRef.current = [];
    zipUrlRef.current = null;
  }, []);

  useEffect(() => {
    const ref = runIdRef;
    return () => {
      ref.current++;
      cleanupUrls();
    };
  }, [cleanupUrls]);

  const handleFilesSelected = useCallback(
    (validated: ValidatedFile[]) => {
      runIdRef.current++;
      cleanupUrls();
      setResults([]);
      setFailed([]);
      setError(null);
      setStatus('idle');
      setStatusMessage('');
      const okFiles = validated.filter((v) => v.status === 'valid').map((v) => v.file);
      setFiles(okFiles);
    },
    [cleanupUrls]
  );

  const handleReset = () => {
    runIdRef.current++;
    cleanupUrls();
    setFiles([]);
    setResults([]);
    setFailed([]);
    setError(null);
    setStatus('idle');
    setStatusMessage('');
    setUploaderKey((k) => k + 1);
  };

  const toggleIcoSize = (size: number) => {
    setIcoSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size].sort((a, b) => a - b)
    );
  };

  const handleProcess = async () => {
    if (files.length === 0) return;
    if (mode === 'png-to-ico' && icoSizes.length === 0) {
      setError('Select at least one icon size to include in the ICO file.');
      return;
    }
    if (mode === 'image-watermark' && !watermarkText.trim()) {
      setError('Enter watermark text before converting.');
      return;
    }

    const currentRun = ++runIdRef.current;
    cleanupUrls();
    setFailed([]);
    setError(null);
    setStatus('processing');
    setStatusMessage(`Processing ${files.length} file${files.length > 1 ? 's' : ''} locally...`);

    const succeeded: ConvertedImageResult[] = [];
    const errors: Array<{ name: string; error: string }> = [];

    for (let i = 0; i < files.length; i++) {
      if (runIdRef.current !== currentRun) {
        revokeConvertedUrls(succeeded);
        return;
      }
      const file = files[i];
      setStatusMessage(`Processing ${i + 1} of ${files.length}: ${file.name}`);

      try {
        const targetExt = outputFormat === 'auto' ? undefined : outputFormat;
        if (mode === 'svg-to-png') {
          succeeded.push(
            await convertSvgToRaster(file, file.name, { targetFormat: 'png', scale })
          );
        } else if (mode === 'svg-to-jpg') {
          succeeded.push(
            await convertSvgToRaster(file, file.name, {
              targetFormat: 'jpg',
              scale,
              quality,
              backgroundColor: bgColor,
            })
          );
        } else if (mode === 'ico-to-png') {
          const extracted = await convertIcoToPng(file, file.name, {
            extractAll: extractAllIco,
          });
          succeeded.push(...extracted);
        } else if (mode === 'png-to-ico') {
          succeeded.push(await convertPngToIco(file, file.name, icoSizes));
        } else if (mode === 'image-rotate') {
          succeeded.push(
            await rotateImageFile(file, file.name, {
              angle,
              flipHorizontal: flipH,
              flipVertical: flipV,
              targetExtension: targetExt,
              quality,
              backgroundColor: targetExt === 'jpg' ? bgColor : undefined,
            })
          );
        } else if (mode === 'image-watermark') {
          succeeded.push(
            await watermarkImageFile(file, file.name, {
              text: watermarkText,
              position: watermarkPos,
              opacity: watermarkOpacity,
              color: watermarkColor,
              targetExtension: targetExt,
              quality,
              backgroundColor: targetExt === 'jpg' ? bgColor : undefined,
            })
          );
        } else if (mode === 'remove-image-metadata') {
          succeeded.push(
            await stripImageMetadata(file, file.name, {
              targetExtension: targetExt,
              quality,
              backgroundColor: targetExt === 'jpg' ? bgColor : undefined,
            })
          );
        }
      } catch (err) {
        errors.push({
          name: file.name,
          error: err instanceof Error ? err.message : 'Conversion failed.',
        });
      }
    }

    if (runIdRef.current !== currentRun) {
      revokeConvertedUrls(succeeded);
      return;
    }

    setFailed(errors);
    if (succeeded.length === 0) {
      setStatus('error');
      setError(errors[0]?.error || 'No files could be converted.');
      setStatusMessage('');
      return;
    }

    resultsRef.current = succeeded;
    setResults(succeeded);
    setStatus('done');
    setStatusMessage(
      `Done. Converted ${succeeded.length} output file${succeeded.length > 1 ? 's' : ''}.`
    );
  };

  const handleDownloadZip = async () => {
    if (results.length === 0) return;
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

  const showOutputFormat =
    mode === 'image-rotate' || mode === 'image-watermark' || mode === 'remove-image-metadata';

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
          allowedExtensions={cfg.acceptExtensions}
          maxFileBytes={cfg.maxFileBytes}
          maxBatchCount={cfg.maxFiles}
          multiple={cfg.maxFiles > 1}
          onFilesChange={handleFilesSelected}
        />

        {/* Mode-specific controls */}
        {(mode === 'svg-to-png' || mode === 'svg-to-jpg') && (
          <div className="grid gap-4 sm:grid-cols-3 rounded-xl border border-border-subtle bg-surface-muted/40 p-4">
            <label htmlFor={scaleId} className="space-y-1 text-sm font-medium text-text-primary">
              <span>Scale ({scale}x)</span>
              <input
                id={scaleId}
                type="range"
                min={0.5}
                max={4}
                step={0.5}
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </label>
            {mode === 'svg-to-jpg' && (
              <>
                <label
                  htmlFor={qualityId}
                  className="space-y-1 text-sm font-medium text-text-primary"
                >
                  <span>JPEG Quality ({Math.round(quality * 100)}%)</span>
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
                <label htmlFor={bgId} className="space-y-1 text-sm font-medium text-text-primary">
                  <span>Background Color</span>
                  <input
                    id={bgId}
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="block h-10 w-full rounded-lg border border-border-subtle bg-surface p-1"
                  />
                </label>
              </>
            )}
          </div>
        )}

        {mode === 'ico-to-png' && (
          <div className="rounded-xl border border-border-subtle bg-surface-muted/40 p-4">
            <label className="flex items-center gap-3 text-sm font-medium text-text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={extractAllIco}
                onChange={(e) => setExtractAllIco(e.target.checked)}
                className="h-4 w-4 rounded accent-primary"
              />
              <span>Extract all icon resolutions embedded in the ICO file (otherwise largest only)</span>
            </label>
          </div>
        )}

        {mode === 'png-to-ico' && (
          <div className="rounded-xl border border-border-subtle bg-surface-muted/40 p-4 space-y-2">
            <span className="block text-sm font-medium text-text-primary">
              Icon sizes to include (pixels)
            </span>
            <div className="flex flex-wrap gap-2">
              {ICO_ALLOWED_SIZES.map((size) => {
                const active = icoSizes.includes(size);
                return (
                  <button
                    key={size}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleIcoSize(size)}
                    className={`min-h-10 rounded-lg border px-3 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary ${
                      active
                        ? 'border-primary bg-primary text-white'
                        : 'border-border-subtle bg-surface text-text-primary hover:bg-surface-muted'
                    }`}
                  >
                    {size}×{size}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {mode === 'image-rotate' && (
          <div className="rounded-xl border border-border-subtle bg-surface-muted/40 p-4 space-y-4">
            <div className="space-y-2">
              <span className="block text-sm font-medium text-text-primary">Rotation Angle</span>
              <div className="flex flex-wrap gap-2">
                {([0, 90, 180, 270] as ImageRotateAngle[]).map((a) => (
                  <button
                    key={a}
                    type="button"
                    aria-pressed={angle === a}
                    onClick={() => setAngle(a)}
                    className={`min-h-10 rounded-lg border px-4 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary ${
                      angle === a
                        ? 'border-primary bg-primary text-white'
                        : 'border-border-subtle bg-surface text-text-primary'
                    }`}
                  >
                    {a}°
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2 text-sm font-medium text-text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={flipH}
                  onChange={(e) => setFlipH(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                <span>Flip horizontally</span>
              </label>
              <label className="flex items-center gap-2 text-sm font-medium text-text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={flipV}
                  onChange={(e) => setFlipV(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                <span>Flip vertically</span>
              </label>
            </div>
          </div>
        )}

        {mode === 'image-watermark' && (
          <div className="grid gap-4 sm:grid-cols-2 rounded-xl border border-border-subtle bg-surface-muted/40 p-4">
            <label htmlFor={wmTextId} className="space-y-1 text-sm font-medium text-text-primary">
              <span>Watermark Text</span>
              <input
                id={wmTextId}
                type="text"
                maxLength={100}
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                placeholder="e.g. © Your Name"
                className="w-full min-h-10 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-primary"
              />
            </label>
            <label htmlFor={wmPosId} className="space-y-1 text-sm font-medium text-text-primary">
              <span>Position</span>
              <select
                id={wmPosId}
                value={watermarkPos}
                onChange={(e) => setWatermarkPos(e.target.value as WatermarkPosition)}
                className="w-full min-h-10 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-primary"
              >
                <option value="bottom-right">Bottom Right</option>
                <option value="bottom-left">Bottom Left</option>
                <option value="top-right">Top Right</option>
                <option value="top-left">Top Left</option>
                <option value="center">Center</option>
                <option value="tile">Diagonal Tile</option>
              </select>
            </label>
            <label
              htmlFor={wmOpacityId}
              className="space-y-1 text-sm font-medium text-text-primary"
            >
              <span>Opacity ({Math.round(watermarkOpacity * 100)}%)</span>
              <input
                id={wmOpacityId}
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={watermarkOpacity}
                onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </label>
            <label htmlFor={wmColorId} className="space-y-1 text-sm font-medium text-text-primary">
              <span>Text Color</span>
              <input
                id={wmColorId}
                type="color"
                value={watermarkColor}
                onChange={(e) => setWatermarkColor(e.target.value)}
                className="block h-10 w-full rounded-lg border border-border-subtle bg-surface p-1"
              />
            </label>
          </div>
        )}

        {showOutputFormat && (
          <div className="grid gap-4 sm:grid-cols-2 rounded-xl border border-border-subtle bg-surface-muted/40 p-4">
            <label htmlFor={formatId} className="space-y-1 text-sm font-medium text-text-primary">
              <span>Output Format</span>
              <select
                id={formatId}
                value={outputFormat}
                onChange={(e) =>
                  setOutputFormat(e.target.value as 'auto' | 'png' | 'jpg' | 'webp')
                }
                className="w-full min-h-10 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-primary"
              >
                <option value="auto">Keep matching format (fallback PNG)</option>
                <option value="png">PNG (lossless)</option>
                <option value="jpg">JPG (smaller, no transparency)</option>
                <option value="webp">WebP</option>
              </select>
            </label>
            {outputFormat !== 'png' && (
              <label
                htmlFor={qualityId}
                className="space-y-1 text-sm font-medium text-text-primary"
              >
                <span>Quality for JPG/WebP ({Math.round(quality * 100)}%)</span>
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
            )}
          </div>
        )}

        {/* Action Bar */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={files.length === 0 || status === 'processing'}
            onClick={handleProcess}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-40"
          >
            {status === 'processing' && <Loader2 className="h-4 w-4 animate-spin" />}
            {cfg.actionLabel}
          </button>

          {(files.length > 0 || results.length > 0 || error) && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-sm font-semibold text-text-primary hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary"
            >
              <RefreshCw className="h-4 w-4" />
              Reset
            </button>
          )}
        </div>

        {/* Live Status */}
        <div aria-live="polite" className="space-y-3">
          {statusMessage && (
            <p
              className={`flex items-center gap-2 text-sm font-medium ${
                status === 'done' ? 'text-emerald-700 dark:text-emerald-400' : 'text-text-muted'
              }`}
            >
              {status === 'done' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              {statusMessage}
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

          {failed.length > 0 && status === 'done' && (
            <div
              role="alert"
              className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200 space-y-1"
            >
              <p className="font-semibold">Some files could not be processed:</p>
              <ul className="list-disc pl-5 space-y-0.5">
                {failed.map((f) => (
                  <li key={`${f.name}-${f.error}`}>
                    {f.name}: {f.error}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Results */}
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
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-semibold text-text-primary hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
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
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-text-primary">{item.name}</p>
                    <p className="text-xs text-text-muted">
                      {formatBytes(item.size)}
                      {item.width && item.height ? ` · ${item.width}×${item.height} px` : ''}
                    </p>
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
