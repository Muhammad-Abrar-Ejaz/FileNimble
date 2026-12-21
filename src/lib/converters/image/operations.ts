import { decodeImage } from './decoder';
import { getOutputImageFilename } from './encoder';
import { detectImageFormat } from './signatures';
import { validateImageDimensions } from './transforms';
import type { ConvertedImageResult } from './types';

export type ImageRotateAngle = 0 | 90 | 180 | 270;
export type WatermarkPosition =
  | 'top-left'
  | 'top-right'
  | 'center'
  | 'bottom-left'
  | 'bottom-right'
  | 'tile';

export interface RotateImageOptions {
  angle: ImageRotateAngle;
  flipHorizontal?: boolean;
  flipVertical?: boolean;
  targetExtension?: 'jpg' | 'png' | 'webp';
  quality?: number;
  backgroundColor?: string;
}

export interface WatermarkImageOptions {
  text: string;
  position: WatermarkPosition;
  fontSize?: number; // px relative to image width scaling
  opacity?: number; // 0.05 to 1.0
  color?: string;
  targetExtension?: 'jpg' | 'png' | 'webp';
  quality?: number;
  backgroundColor?: string;
}

export interface StripMetadataOptions {
  targetExtension?: 'jpg' | 'png' | 'webp';
  quality?: number;
  backgroundColor?: string;
}

function resolveTarget(
  detected: string,
  requested?: 'jpg' | 'png' | 'webp'
): { ext: 'jpg' | 'png' | 'webp'; mime: 'image/jpeg' | 'image/png' | 'image/webp' } {
  const ext: 'jpg' | 'png' | 'webp' =
    requested ??
    (detected === 'png' || detected === 'webp' || detected === 'jpg'
      ? (detected as 'jpg' | 'png' | 'webp')
      : 'png');
  const mime =
    ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  return { ext, mime };
}

/**
 * Rotates (90/180/270 deg) and/or flips an image locally using HTML5 Canvas.
 */
export async function rotateImageFile(
  file: Blob,
  originalFilename: string,
  options: RotateImageOptions
): Promise<ConvertedImageResult> {
  const detected = await detectImageFormat(file);
  if (!detected || !['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'].includes(detected)) {
    throw new Error(`Unsupported or invalid image: "${originalFilename}".`);
  }

  const { ext, mime } = resolveTarget(detected, options.targetExtension);
  const decoded = await decodeImage(file, originalFilename);
  const canvas = document.createElement('canvas');

  try {
    validateImageDimensions(decoded.width, decoded.height);
    const swap = options.angle === 90 || options.angle === 270;
    const outW = swap ? decoded.height : decoded.width;
    const outH = swap ? decoded.width : decoded.height;

    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d', { alpha: mime !== 'image/jpeg' });
    if (!ctx) throw new Error('Could not acquire 2D canvas context.');

    if (mime === 'image/jpeg' || options.backgroundColor) {
      ctx.fillStyle = options.backgroundColor || '#FFFFFF';
      ctx.fillRect(0, 0, outW, outH);
    }

    ctx.translate(outW / 2, outH / 2);
    ctx.rotate((options.angle * Math.PI) / 180);
    ctx.scale(options.flipHorizontal ? -1 : 1, options.flipVertical ? -1 : 1);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    decoded.drawTo(
      ctx,
      0,
      0,
      decoded.width,
      decoded.height,
      -decoded.width / 2,
      -decoded.height / 2,
      decoded.width,
      decoded.height
    );

    const quality = mime === 'image/png' ? undefined : Math.min(Math.max(options.quality ?? 0.9, 0.1), 1.0);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error(`Failed to encode rotated ${ext.toUpperCase()}.`))),
        mime,
        quality
      );
    });

    return {
      name: getOutputImageFilename(originalFilename, ext),
      size: blob.size,
      blob,
      blobUrl: URL.createObjectURL(blob),
      mimeType: mime,
      originalName: originalFilename,
      originalSize: file.size,
      width: outW,
      height: outH,
    };
  } finally {
    decoded.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Applies a configurable text watermark to an image locally using HTML5 Canvas.
 */
export async function watermarkImageFile(
  file: Blob,
  originalFilename: string,
  options: WatermarkImageOptions
): Promise<ConvertedImageResult> {
  const cleanText = options.text.trim();
  if (!cleanText || cleanText.length > 100) {
    throw new Error('Enter watermark text between 1 and 100 characters.');
  }

  const detected = await detectImageFormat(file);
  if (!detected || !['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'].includes(detected)) {
    throw new Error(`Unsupported or invalid image: "${originalFilename}".`);
  }

  const { ext, mime } = resolveTarget(detected, options.targetExtension);
  const decoded = await decodeImage(file, originalFilename);
  const canvas = document.createElement('canvas');

  try {
    validateImageDimensions(decoded.width, decoded.height);
    const outW = decoded.width;
    const outH = decoded.height;
    canvas.width = outW;
    canvas.height = outH;

    const ctx = canvas.getContext('2d', { alpha: mime !== 'image/jpeg' });
    if (!ctx) throw new Error('Could not acquire 2D canvas context.');

    if (mime === 'image/jpeg' || options.backgroundColor) {
      ctx.fillStyle = options.backgroundColor || '#FFFFFF';
      ctx.fillRect(0, 0, outW, outH);
    }

    decoded.drawTo(ctx, 0, 0, outW, outH, 0, 0, outW, outH);

    const fontSize = Math.max(12, Math.min(Math.round(options.fontSize ?? Math.max(20, outW / 18)), 320));
    const opacity = Math.min(Math.max(options.opacity ?? 0.45, 0.05), 1.0);
    const pad = Math.max(16, Math.round(Math.min(outW, outH) * 0.04));

    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.fillStyle = options.color || '#FFFFFF';
    ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = Math.max(2, Math.round(fontSize * 0.1));
    ctx.shadowOffsetX = 1;
    ctx.shadowOffsetY = 1;

    if (options.position === 'tile') {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const stepX = Math.max(fontSize * cleanText.length * 0.85, 160);
      const stepY = Math.max(fontSize * 3.5, 120);
      ctx.translate(outW / 2, outH / 2);
      ctx.rotate((-25 * Math.PI) / 180);
      for (let y = -outH * 1.2; y <= outH * 1.2; y += stepY) {
        for (let x = -outW * 1.2; x <= outW * 1.2; x += stepX) {
          ctx.fillText(cleanText, x, y);
        }
      }
    } else if (options.position === 'center') {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cleanText, outW / 2, outH / 2);
    } else {
      const isLeft = options.position.endsWith('left');
      const isTop = options.position.startsWith('top');
      ctx.textAlign = isLeft ? 'left' : 'right';
      ctx.textBaseline = isTop ? 'top' : 'bottom';
      ctx.fillText(cleanText, isLeft ? pad : outW - pad, isTop ? pad : outH - pad);
    }
    ctx.restore();

    const quality = mime === 'image/png' ? undefined : Math.min(Math.max(options.quality ?? 0.9, 0.1), 1.0);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error(`Failed to encode watermarked ${ext.toUpperCase()}.`))),
        mime,
        quality
      );
    });

    return {
      name: getOutputImageFilename(originalFilename, ext),
      size: blob.size,
      blob,
      blobUrl: URL.createObjectURL(blob),
      mimeType: mime,
      originalName: originalFilename,
      originalSize: file.size,
      width: outW,
      height: outH,
    };
  } finally {
    decoded.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Re-encodes image pixels through HTML5 Canvas to strip EXIF, GPS, IPTC, and XMP metadata.
 */
export async function stripImageMetadata(
  file: Blob,
  originalFilename: string,
  options: StripMetadataOptions = {}
): Promise<ConvertedImageResult> {
  const detected = await detectImageFormat(file);
  if (!detected || !['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'].includes(detected)) {
    throw new Error(`Unsupported or invalid image: "${originalFilename}".`);
  }

  const { ext, mime } = resolveTarget(detected, options.targetExtension);
  const decoded = await decodeImage(file, originalFilename);
  const canvas = document.createElement('canvas');

  try {
    validateImageDimensions(decoded.width, decoded.height);
    canvas.width = decoded.width;
    canvas.height = decoded.height;
    const ctx = canvas.getContext('2d', { alpha: mime !== 'image/jpeg' });
    if (!ctx) throw new Error('Could not acquire 2D canvas context.');

    if (mime === 'image/jpeg' || options.backgroundColor) {
      ctx.fillStyle = options.backgroundColor || '#FFFFFF';
      ctx.fillRect(0, 0, decoded.width, decoded.height);
    }

    decoded.drawTo(ctx, 0, 0, decoded.width, decoded.height, 0, 0, decoded.width, decoded.height);

    const quality = mime === 'image/png' ? undefined : Math.min(Math.max(options.quality ?? 0.92, 0.1), 1.0);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error(`Failed to re-encode clean ${ext.toUpperCase()}.`))),
        mime,
        quality
      );
    });

    return {
      name: getOutputImageFilename(originalFilename, ext),
      size: blob.size,
      blob,
      blobUrl: URL.createObjectURL(blob),
      mimeType: mime,
      originalName: originalFilename,
      originalSize: file.size,
      width: decoded.width,
      height: decoded.height,
    };
  } finally {
    decoded.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}
