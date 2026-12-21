import { sanitizeFilename } from '@/lib/utils';
import { MAX_IMAGE_DIMENSION, MAX_IMAGE_PIXELS, validateImageDimensions } from './transforms';
import type { ConvertedImageResult } from './types';

export const MAX_SVG_BYTES = 5 * 1024 * 1024; // 5 MiB

const UNSAFE_ELEMENTS = new Set([
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'link',
  'meta',
  'applet',
  'audio',
  'video',
]);

const URL_ATTRS = new Set(['href', 'xlink:href', 'src', 'action', 'formaction', 'data']);

export interface SvgRasterOptions {
  targetFormat: 'png' | 'jpg';
  scale?: number;
  width?: number;
  height?: number;
  quality?: number;
  backgroundColor?: string;
}

export interface SanitizedSvgInfo {
  markup: string;
  width: number;
  height: number;
  strippedCount: number;
}

function parseSvgLength(value: string | null): number | null {
  if (!value) return null;
  const match = value.trim().match(/^([0-9]+(?:\.[0-9]+)?)(px|pt|pc|mm|cm|in)?$/i);
  if (!match) return null;
  const num = Number.parseFloat(match[1]);
  if (!Number.isFinite(num) || num <= 0) return null;
  const unit = (match[2] || 'px').toLowerCase();
  const multipliers: Record<string, number> = {
    px: 1,
    pt: 96 / 72,
    pc: 16,
    in: 96,
    cm: 96 / 2.54,
    mm: 96 / 25.4,
  };
  return num * (multipliers[unit] ?? 1);
}

/**
 * Validates and sanitizes SVG XML markup to prevent script execution,
 * external resource fetches, XXE/entity expansion, and foreignObject HTML.
 */
export function sanitizeSvg(rawSvg: string): SanitizedSvgInfo {
  if (!rawSvg || !rawSvg.trim()) {
    throw new Error('The SVG file is empty.');
  }
  if (rawSvg.length > MAX_SVG_BYTES) {
    throw new Error('SVG files must be 5 MiB or smaller.');
  }
  if (/<!(?:DOCTYPE|ENTITY)/i.test(rawSvg)) {
    throw new Error('SVG files containing DOCTYPE or ENTITY declarations are not supported for security reasons.');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(rawSvg, 'image/svg+xml');
  const parserError = doc.querySelector('parsererror');
  if (parserError) {
    throw new Error('This file is not valid SVG XML. Check the markup and try again.');
  }

  const root = doc.documentElement;
  if (!root || root.localName.toLowerCase() !== 'svg') {
    throw new Error('The uploaded file does not have a valid <svg> root element.');
  }

  let strippedCount = 0;

  const sanitizeNode = (el: Element) => {
    for (const child of Array.from(el.children)) {
      const tag = child.localName.toLowerCase();
      if (UNSAFE_ELEMENTS.has(tag)) {
        child.remove();
        strippedCount++;
        continue;
      }
      sanitizeNode(child);
    }

    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim();

      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
        strippedCount++;
        continue;
      }

      if (URL_ATTRS.has(name)) {
        if (val && !val.startsWith('#')) {
          el.removeAttribute(attr.name);
          strippedCount++;
        }
        continue;
      }

      if (name === 'style') {
        const lower = val.toLowerCase();
        if (
          lower.includes('@import') ||
          lower.includes('expression(') ||
          /url\s*\(\s*['"]?\s*(?!#)/i.test(val)
        ) {
          el.removeAttribute(attr.name);
          strippedCount++;
        }
        continue;
      }

      if (/url\s*\(\s*['"]?\s*(?!#)/i.test(val)) {
        el.removeAttribute(attr.name);
        strippedCount++;
      }
    }

    if (el.localName.toLowerCase() === 'style' && el.textContent) {
      const css = el.textContent;
      if (
        /@import/i.test(css) ||
        /expression\s*\(/i.test(css) ||
        /url\s*\(\s*['"]?\s*(?!#)/i.test(css)
      ) {
        el.textContent = css
          .replace(/@import[^;]*;?/gi, '')
          .replace(/expression\s*\([^)]*\)/gi, '')
          .replace(/url\s*\(\s*['"]?\s*(?!#)[^)]*\)/gi, 'none');
        strippedCount++;
      }
    }
  };

  sanitizeNode(root);

  let width = parseSvgLength(root.getAttribute('width'));
  let height = parseSvgLength(root.getAttribute('height'));

  const viewBox = root.getAttribute('viewBox');
  if ((!width || !height) && viewBox) {
    const parts = viewBox
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite) && parts[2] > 0 && parts[3] > 0) {
      if (!width && !height) {
        width = parts[2];
        height = parts[3];
      } else if (!width && height) {
        width = (height * parts[2]) / parts[3];
      } else if (width && !height) {
        height = (width * parts[3]) / parts[2];
      }
    }
  }

  width = Math.max(1, Math.round(width ?? 512));
  height = Math.max(1, Math.round(height ?? 512));

  if (!root.getAttribute('xmlns')) {
    root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }

  const serializer = new XMLSerializer();
  return {
    markup: serializer.serializeToString(root),
    width,
    height,
    strippedCount,
  };
}

export function isSvgFilename(name: string): boolean {
  return /\.svg$/i.test(name);
}

/**
 * Safely rasterizes a sanitized SVG into a PNG or JPG image via HTML5 Canvas.
 */
export async function convertSvgToRaster(
  file: Blob,
  originalFilename: string,
  options: SvgRasterOptions
): Promise<ConvertedImageResult> {
  if (file.size === 0) {
    throw new Error(`"${originalFilename}" is empty.`);
  }
  if (file.size > MAX_SVG_BYTES) {
    throw new Error('SVG files must be 5 MiB or smaller.');
  }

  const rawText = await file.text();
  const sanitized = sanitizeSvg(rawText);

  let outW = sanitized.width;
  let outH = sanitized.height;

  if (options.width && options.height) {
    outW = Math.round(options.width);
    outH = Math.round(options.height);
  } else if (options.width) {
    outW = Math.round(options.width);
    outH = Math.max(1, Math.round((outW * sanitized.height) / sanitized.width));
  } else if (options.height) {
    outH = Math.round(options.height);
    outW = Math.max(1, Math.round((outH * sanitized.width) / sanitized.height));
  } else if (options.scale && Number.isFinite(options.scale)) {
    const scale = Math.min(Math.max(options.scale, 0.1), 10);
    outW = Math.max(1, Math.round(sanitized.width * scale));
    outH = Math.max(1, Math.round(sanitized.height * scale));
  }

  validateImageDimensions(outW, outH);
  if (outW > MAX_IMAGE_DIMENSION || outH > MAX_IMAGE_DIMENSION || outW * outH > MAX_IMAGE_PIXELS) {
    throw new Error('Output dimensions exceed the browser safety limit (24 MP, 16,384 px per side).');
  }

  const svgBlob = new Blob([sanitized.markup], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);
  const canvas = document.createElement('canvas');

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Browser could not render SVG "${originalFilename}".`));
      el.src = svgUrl;
    });

    canvas.width = outW;
    canvas.height = outH;
    const isJpg = options.targetFormat === 'jpg';
    const ctx = canvas.getContext('2d', { alpha: !isJpg });
    if (!ctx) {
      throw new Error('Could not acquire 2D canvas context.');
    }

    if (isJpg || options.backgroundColor) {
      ctx.fillStyle = options.backgroundColor || '#FFFFFF';
      ctx.fillRect(0, 0, outW, outH);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, outW, outH);

    const targetMime = isJpg ? 'image/jpeg' : 'image/png';
    const quality = isJpg ? Math.min(Math.max(options.quality ?? 0.9, 0.1), 1.0) : undefined;

    const outputBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error(`Failed to encode ${options.targetFormat.toUpperCase()}.`))),
        targetMime,
        quality
      );
    });

    const base = originalFilename.replace(/\.[^/.]+$/, '');
    const safeBase = sanitizeFilename(base) || 'converted';
    const name = `${safeBase}.${options.targetFormat}`;

    return {
      name,
      size: outputBlob.size,
      blob: outputBlob,
      blobUrl: URL.createObjectURL(outputBlob),
      mimeType: targetMime,
      originalName: originalFilename,
      originalSize: file.size,
      width: outW,
      height: outH,
    };
  } finally {
    URL.revokeObjectURL(svgUrl);
    canvas.width = 0;
    canvas.height = 0;
  }
}
