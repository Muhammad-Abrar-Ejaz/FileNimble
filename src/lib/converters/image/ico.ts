import { sanitizeFilename } from '@/lib/utils';
import { decodeImage } from './decoder';
import { validateImageDimensions } from './transforms';
import type { ConvertedImageResult } from './types';

export const MAX_ICO_BYTES = 10 * 1024 * 1024; // 10 MiB
export const MAX_ICO_FRAMES = 64;
export const ICO_ALLOWED_SIZES = [16, 32, 48, 64, 128, 256] as const;

export interface IcoFrame {
  width: number;
  height: number;
  bitCount: number;
  bytes: Uint8Array;
  isPng: boolean;
}

/**
 * Checks whether raw bytes begin with a valid Windows ICO header (00 00 01 00).
 */
export function isIcoBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 6 &&
    bytes[0] === 0x00 &&
    bytes[1] === 0x00 &&
    bytes[2] === 0x01 &&
    bytes[3] === 0x00
  );
}

export async function isIcoFile(file: Blob): Promise<boolean> {
  if (!file || file.size < 6) return false;
  const header = new Uint8Array(await file.slice(0, 6).arrayBuffer());
  return isIcoBytes(header);
}

/**
 * Parses ICO directory entries with strict bounds checking.
 */
export function parseIcoFrames(buffer: ArrayBuffer): IcoFrame[] {
  const bytes = new Uint8Array(buffer);
  if (!isIcoBytes(bytes)) {
    throw new Error('The file does not have a valid Windows ICO header.');
  }
  const view = new DataView(buffer);
  const count = view.getUint16(4, true);
  if (count < 1 || count > MAX_ICO_FRAMES) {
    throw new Error(`ICO file must contain between 1 and ${MAX_ICO_FRAMES} image frames.`);
  }
  const directoryEnd = 6 + count * 16;
  if (bytes.length < directoryEnd) {
    throw new Error('ICO directory table is truncated or corrupt.');
  }

  const frames: IcoFrame[] = [];
  for (let i = 0; i < count; i++) {
    const entryOffset = 6 + i * 16;
    const rawW = view.getUint8(entryOffset);
    const rawH = view.getUint8(entryOffset + 1);
    const width = rawW === 0 ? 256 : rawW;
    const height = rawH === 0 ? 256 : rawH;
    const bitCount = view.getUint16(entryOffset + 6, true);
    const size = view.getUint32(entryOffset + 8, true);
    const offset = view.getUint32(entryOffset + 12, true);

    if (size === 0 || offset < directoryEnd || offset + size > bytes.length) {
      throw new Error(`ICO frame #${i + 1} has invalid offset or size bounds.`);
    }

    const frameBytes = bytes.slice(offset, offset + size);
    const isPng =
      frameBytes.length >= 8 &&
      frameBytes[0] === 0x89 &&
      frameBytes[1] === 0x50 &&
      frameBytes[2] === 0x4e &&
      frameBytes[3] === 0x47 &&
      frameBytes[4] === 0x0d &&
      frameBytes[5] === 0x0a &&
      frameBytes[6] === 0x1a &&
      frameBytes[7] === 0x0a;

    frames.push({ width, height, bitCount, bytes: frameBytes, isPng });
  }

  return frames;
}

/**
 * Wraps a DIB (BITMAPINFOHEADER + pixel data) frame into a standard BMP file header
 * so the browser can decode it natively via Image/Canvas.
 */
function wrapDibAsBmp(dibBytes: Uint8Array): Uint8Array {
  if (dibBytes.length < 40) {
    throw new Error('ICO bitmap frame is too small to be valid.');
  }
  const view = new DataView(dibBytes.buffer, dibBytes.byteOffset, dibBytes.byteLength);
  const headerSize = view.getUint32(0, true);
  if (headerSize < 40) {
    throw new Error('Unsupported legacy ICO bitmap header.');
  }
  const bitCount = view.getUint16(14, true);
  const colorsUsed = view.getUint32(32, true);
  const paletteEntries = colorsUsed || (bitCount <= 8 ? 1 << bitCount : 0);
  const pixelOffset = 14 + headerSize + paletteEntries * 4;

  // ICO stores combined XOR+AND mask height (2x actual height)
  const storedHeight = view.getInt32(8, true);
  const actualHeight = Math.trunc(storedHeight / 2);

  const bmp = new Uint8Array(14 + dibBytes.length);
  const bmpView = new DataView(bmp.buffer);
  bmp[0] = 0x42; // 'B'
  bmp[1] = 0x4d; // 'M'
  bmpView.setUint32(2, bmp.length, true);
  bmpView.setUint32(10, pixelOffset, true);
  bmp.set(dibBytes, 14);
  bmpView.setInt32(14 + 8, actualHeight, true);

  return bmp;
}

async function renderFrameToPng(
  frame: IcoFrame,
  baseName: string,
  index: number,
  includeSizeSuffix: boolean
): Promise<ConvertedImageResult> {
  const safeBase = sanitizeFilename(baseName.replace(/\.ico$/i, '')) || 'icon';
  const suffix = includeSizeSuffix ? `-${frame.width}x${frame.height}-${index + 1}` : '';
  const outputName = `${safeBase}${suffix}.png`;

  if (frame.isPng) {
    const blob = new Blob([new Uint8Array(frame.bytes)], { type: 'image/png' });
    return {
      name: outputName,
      size: blob.size,
      blob,
      blobUrl: URL.createObjectURL(blob),
      mimeType: 'image/png',
      originalName: baseName,
      originalSize: frame.bytes.length,
      width: frame.width,
      height: frame.height,
    };
  }

  const bmpBytes = wrapDibAsBmp(frame.bytes);
  const bmpBlob = new Blob([new Uint8Array(bmpBytes)], { type: 'image/bmp' });
  const decoded = await decodeImage(bmpBlob, outputName);
  const canvas = document.createElement('canvas');

  try {
    validateImageDimensions(decoded.width, decoded.height);
    canvas.width = decoded.width;
    canvas.height = decoded.height;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      throw new Error('Could not acquire 2D canvas context.');
    }
    decoded.drawTo(ctx, 0, 0, decoded.width, decoded.height, 0, 0, decoded.width, decoded.height);
    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode extracted ICO frame to PNG.'))),
        'image/png'
      );
    });
    return {
      name: outputName,
      size: pngBlob.size,
      blob: pngBlob,
      blobUrl: URL.createObjectURL(pngBlob),
      mimeType: 'image/png',
      originalName: baseName,
      originalSize: frame.bytes.length,
      width: decoded.width,
      height: decoded.height,
    };
  } finally {
    decoded.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Extracts PNG image(s) from a Windows ICO file in the browser.
 */
export async function convertIcoToPng(
  file: Blob,
  originalFilename: string,
  options: { extractAll?: boolean } = {}
): Promise<ConvertedImageResult[]> {
  if (file.size === 0) {
    throw new Error(`"${originalFilename}" is empty.`);
  }
  if (file.size > MAX_ICO_BYTES) {
    throw new Error('ICO files must be 10 MiB or smaller.');
  }

  const buffer = await file.arrayBuffer();
  const frames = parseIcoFrames(buffer);

  if (options.extractAll) {
    const results: ConvertedImageResult[] = [];
    try {
      for (let i = 0; i < frames.length; i++) {
        results.push(await renderFrameToPng(frames[i], originalFilename, i, true));
      }
      return results;
    } catch (err) {
      results.forEach((r) => URL.revokeObjectURL(r.blobUrl));
      throw err;
    }
  }

  // Pick the highest resolution frame (tie-break by highest bit depth)
  const best = [...frames].sort(
    (a, b) => b.width * b.height - a.width * a.height || b.bitCount - a.bitCount
  )[0];
  return [await renderFrameToPng(best, originalFilename, 0, false)];
}

/**
 * Packs PNG-compressed image entries into a valid multi-resolution Windows ICO container.
 */
export function encodePngEntriesToIco(
  entries: Array<{ width: number; height: number; pngBytes: Uint8Array }>
): Uint8Array {
  if (entries.length === 0 || entries.length > ICO_ALLOWED_SIZES.length) {
    throw new Error('Select between 1 and 6 icon sizes.');
  }

  const headerSize = 6;
  const dirSize = entries.length * 16;
  const totalBytes =
    headerSize + dirSize + entries.reduce((sum, e) => sum + e.pngBytes.length, 0);

  const output = new Uint8Array(totalBytes);
  const view = new DataView(output.buffer);

  // ICONDIR header
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type: 1 = ICO
  view.setUint16(4, entries.length, true); // count

  let dataOffset = headerSize + dirSize;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (entry.width < 1 || entry.width > 256 || entry.height < 1 || entry.height > 256) {
      throw new Error('ICO dimensions must be between 1 and 256 pixels.');
    }
    const dirOffset = headerSize + i * 16;
    output[dirOffset] = entry.width === 256 ? 0 : entry.width;
    output[dirOffset + 1] = entry.height === 256 ? 0 : entry.height;
    output[dirOffset + 2] = 0; // palette count
    output[dirOffset + 3] = 0; // reserved
    view.setUint16(dirOffset + 4, 1, true); // color planes
    view.setUint16(dirOffset + 6, 32, true); // bits per pixel
    view.setUint32(dirOffset + 8, entry.pngBytes.length, true);
    view.setUint32(dirOffset + 12, dataOffset, true);

    output.set(entry.pngBytes, dataOffset);
    dataOffset += entry.pngBytes.length;
  }

  return output;
}

/**
 * Converts a PNG (or supported raster image) into a multi-size Windows ICO file.
 */
export async function convertPngToIco(
  file: Blob,
  originalFilename: string,
  sizes: number[] = [16, 32, 48, 256]
): Promise<ConvertedImageResult> {
  const cleanSizes = Array.from(
    new Set(
      sizes
        .map((s) => Math.round(s))
        .filter((s) => Number.isFinite(s) && s >= 16 && s <= 256)
    )
  ).sort((a, b) => a - b);

  if (cleanSizes.length === 0) {
    throw new Error('Select at least one valid icon size between 16 and 256 pixels.');
  }

  const decoded = await decodeImage(file, originalFilename);
  const canvas = document.createElement('canvas');

  try {
    validateImageDimensions(decoded.width, decoded.height);
    const entries: Array<{ width: number; height: number; pngBytes: Uint8Array }> = [];

    for (const size of cleanSizes) {
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) {
        throw new Error('Could not acquire 2D canvas context.');
      }
      ctx.clearRect(0, 0, size, size);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Fit image centered preserving aspect ratio inside square icon
      const scale = Math.min(size / decoded.width, size / decoded.height);
      const drawW = Math.max(1, Math.round(decoded.width * scale));
      const drawH = Math.max(1, Math.round(decoded.height * scale));
      const dx = Math.round((size - drawW) / 2);
      const dy = Math.round((size - drawH) / 2);

      decoded.drawTo(ctx, 0, 0, decoded.width, decoded.height, dx, dy, drawW, drawH);

      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(`Failed to encode ${size}x${size} PNG frame.`))),
          'image/png'
        );
      });
      entries.push({
        width: size,
        height: size,
        pngBytes: new Uint8Array(await pngBlob.arrayBuffer()),
      });
    }

    const icoBytes = encodePngEntriesToIco(entries);
    const icoBlob = new Blob([new Uint8Array(icoBytes)], { type: 'image/x-icon' });
    const safeBase = sanitizeFilename(originalFilename.replace(/\.[^/.]+$/, '')) || 'favicon';

    return {
      name: `${safeBase}.ico`,
      size: icoBlob.size,
      blob: icoBlob,
      blobUrl: URL.createObjectURL(icoBlob),
      mimeType: 'image/x-icon',
      originalName: originalFilename,
      originalSize: file.size,
      width: cleanSizes[cleanSizes.length - 1],
      height: cleanSizes[cleanSizes.length - 1],
    };
  } finally {
    decoded.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}
