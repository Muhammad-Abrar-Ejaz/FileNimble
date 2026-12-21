import JSZip from 'jszip';
import { XMLParser } from 'fast-xml-parser';
import { sanitizeFilename } from '@/lib/utils';

export const ARCHIVE_LIMITS = {
  maxFiles: 50,
  maxTotalBytes: 100 * 1024 * 1024, // 100 MiB
  maxEntries: 200,
  maxUncompressedBytes: 100 * 1024 * 1024, // 100 MiB
  maxCompressionRatio: 100,
  maxArchiveFileBytes: 50 * 1024 * 1024, // 50 MiB
} as const;

export interface ExtractedZipEntry {
  name: string;
  safeFilename: string;
  size: number;
  blob: Blob;
  blobUrl: string;
  mimeType: string;
}

export function isSafeArchiveEntryPath(entryPath: string): boolean {
  if (!entryPath || entryPath.length > 500) return false;
  if (entryPath.includes('\0')) return false;
  if (entryPath.startsWith('/') || entryPath.startsWith('\\')) return false;
  if (/^[a-zA-Z]:/.test(entryPath)) return false;
  const segments = entryPath.split(/[/\\]/);
  for (const seg of segments) {
    if (seg === '..') return false;
  }
  return true;
}

export function isZipBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) || (bytes[2] === 0x05 && bytes[3] === 0x06))
  );
}

/**
 * Deduplicates filenames safely inside a generated ZIP archive.
 */
function uniqueEntryName(rawName: string, used: Set<string>): string {
  const safe = sanitizeFilename(rawName.split(/[/\\]/).pop() || rawName) || 'file';
  if (!used.has(safe.toLowerCase())) {
    used.add(safe.toLowerCase());
    return safe;
  }
  const dotIdx = safe.lastIndexOf('.');
  const base = dotIdx > 0 ? safe.slice(0, dotIdx) : safe;
  const ext = dotIdx > 0 ? safe.slice(dotIdx) : '';
  let counter = 1;
  while (counter < 10_000) {
    const candidate = `${base}-${counter}${ext}`;
    if (!used.has(candidate.toLowerCase())) {
      used.add(candidate.toLowerCase());
      return candidate;
    }
    counter++;
  }
  return `${base}-${Date.now()}${ext}`;
}

/**
 * Creates a DEFLATE-compressed ZIP archive locally in the browser.
 */
export async function createZipArchive(
  files: File[],
  archiveName = 'archive.zip',
  compressionLevel = 6
): Promise<{ name: string; size: number; blob: Blob; blobUrl: string; fileCount: number }> {
  if (!files.length) throw new Error('Select at least one file to archive.');
  if (files.length > ARCHIVE_LIMITS.maxFiles) {
    throw new Error(`Select at most ${ARCHIVE_LIMITS.maxFiles} files per ZIP archive.`);
  }
  const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
  if (totalBytes > ARCHIVE_LIMITS.maxTotalBytes) {
    throw new Error('Total input size must be 100 MiB or smaller.');
  }

  const zip = new JSZip();
  const used = new Set<string>();
  for (const file of files) {
    const entryName = uniqueEntryName(file.name, used);
    zip.file(entryName, await file.arrayBuffer());
  }

  const level = Math.min(Math.max(Math.round(compressionLevel), 0), 9);
  const blob = await zip.generateAsync({
    type: 'blob',
    compression: level === 0 ? 'STORE' : 'DEFLATE',
    compressionOptions: { level },
  });

  const base = sanitizeFilename(archiveName.replace(/\.zip$/i, '')) || 'archive';
  return {
    name: `${base}.zip`,
    size: blob.size,
    blob,
    blobUrl: URL.createObjectURL(blob),
    fileCount: files.length,
  };
}

/**
 * Safely validates and extracts files from a ZIP archive in the browser,
 * guarding against zip-slip path traversal and excessive decompression bombs.
 */
export async function extractZipArchive(
  file: Blob,
  originalFilename: string
): Promise<ExtractedZipEntry[]> {
  if (!file || file.size === 0) throw new Error(`"${originalFilename}" is empty.`);
  if (file.size > ARCHIVE_LIMITS.maxArchiveFileBytes) {
    throw new Error('ZIP archives must be 50 MiB or smaller for browser extraction.');
  }
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (!isZipBytes(bytes)) {
    throw new Error('The file does not have a valid ZIP signature.');
  }

  const zip = await JSZip.loadAsync(buffer);
  const entries = Object.values(zip.files);
  if (entries.length > ARCHIVE_LIMITS.maxEntries) {
    throw new Error(`Archive contains more than ${ARCHIVE_LIMITS.maxEntries} entries.`);
  }

  const extracted: ExtractedZipEntry[] = [];
  let totalUncompressed = 0;

  try {
    for (const entry of entries) {
      if (!isSafeArchiveEntryPath(entry.name)) {
        throw new Error(`Rejected unsafe path inside archive: "${entry.name}".`);
      }
      if (entry.dir) continue;

      const data = await entry.async('uint8array');
      totalUncompressed += data.byteLength;
      if (totalUncompressed > ARCHIVE_LIMITS.maxUncompressedBytes) {
        throw new Error('Uncompressed archive size exceeds the 100 MiB browser safety limit.');
      }
      if (
        file.size > 0 &&
        totalUncompressed / Math.max(file.size, 1024) > ARCHIVE_LIMITS.maxCompressionRatio
      ) {
        throw new Error('Archive compression ratio exceeds safety limits (possible zip bomb).');
      }

      const leaf = entry.name.split(/[/\\]/).pop() || entry.name;
      const safeFilename = sanitizeFilename(leaf) || 'extracted-file';
      const exact = new Uint8Array(data.byteLength);
      exact.set(data);
      const blob = new Blob([exact], { type: 'application/octet-stream' });
      extracted.push({
        name: entry.name,
        safeFilename,
        size: blob.size,
        blob,
        blobUrl: URL.createObjectURL(blob),
        mimeType: 'application/octet-stream',
      });
    }

    if (extracted.length === 0) {
      throw new Error('This ZIP archive contains no extractable files.');
    }
    return extracted;
  } catch (err) {
    extracted.forEach((e) => URL.revokeObjectURL(e.blobUrl));
    throw err;
  }
}

function stripXhtmlToText(xhtml: string): string {
  const withoutScripts = xhtml
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<\/(p|div|h[1-6]|li|tr|blockquote|br)\s*>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '');

  return withoutScripts
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function resolveZipRelativePath(baseDir: string, href: string): string {
  const cleanHref = href.split('#')[0].split('?')[0];
  const combined = baseDir ? `${baseDir}/${cleanHref}` : cleanHref;
  const parts = combined.split('/');
  const out: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}

/**
 * Extracts readable plain text from an unencrypted DRM-free EPUB file locally in the browser.
 */
export async function extractEpubToText(
  file: Blob,
  originalFilename: string
): Promise<{ name: string; text: string; size: number; blob: Blob; blobUrl: string; chapters: number }> {
  if (!file || file.size === 0) throw new Error(`"${originalFilename}" is empty.`);
  if (file.size > ARCHIVE_LIMITS.maxArchiveFileBytes) {
    throw new Error('EPUB files must be 50 MiB or smaller.');
  }
  const buffer = await file.arrayBuffer();
  if (!isZipBytes(new Uint8Array(buffer))) {
    throw new Error('This file is not a valid EPUB (ZIP container).');
  }

  const zip = await JSZip.loadAsync(buffer);
  const allEntries = Object.values(zip.files);
  if (allEntries.length > 500) {
    throw new Error('EPUB archive contains too many internal entries.');
  }
  for (const entry of allEntries) {
    if (!isSafeArchiveEntryPath(entry.name)) {
      throw new Error(`Rejected unsafe path inside EPUB: "${entry.name}".`);
    }
  }

  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });
  const containerFile = zip.file('META-INF/container.xml');
  if (!containerFile) {
    throw new Error('Missing META-INF/container.xml — this may not be a valid EPUB file.');
  }
  const containerXml = parser.parse(await containerFile.async('string'));
  const rootfile = containerXml?.container?.rootfiles?.rootfile;
  const opfPath: string | undefined = Array.isArray(rootfile)
    ? rootfile[0]?.['@_full-path']
    : rootfile?.['@_full-path'];
  if (!opfPath || !isSafeArchiveEntryPath(opfPath)) {
    throw new Error('Could not locate OPF package manifest in EPUB.');
  }
  const opfEntry = zip.file(opfPath);
  if (!opfEntry) throw new Error(`EPUB manifest "${opfPath}" not found.`);

  const opfXml = parser.parse(await opfEntry.async('string'));
  const pkg = opfXml?.package;
  const rawItems = pkg?.manifest?.item;
  const items = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];
  const manifestMap = new Map<string, string>();
  for (const item of items) {
    if (item?.['@_id'] && item?.['@_href']) {
      manifestMap.set(String(item['@_id']), String(item['@_href']));
    }
  }

  const rawSpine = pkg?.spine?.itemref;
  const spineRefs = Array.isArray(rawSpine) ? rawSpine : rawSpine ? [rawSpine] : [];
  const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';

  const chunks: string[] = [];
  let totalTextBytes = 0;

  for (const ref of spineRefs) {
    const idref = ref?.['@_idref'];
    if (!idref) continue;
    const href = manifestMap.get(String(idref));
    if (!href) continue;
    const targetPath = resolveZipRelativePath(opfDir, href);
    if (!isSafeArchiveEntryPath(targetPath)) continue;
    const chapterFile = zip.file(targetPath);
    if (!chapterFile) continue;

    const rawHtml = await chapterFile.async('string');
    const clean = stripXhtmlToText(rawHtml);
    if (clean) {
      totalTextBytes += clean.length;
      if (totalTextBytes > 50 * 1024 * 1024) {
        throw new Error('Extracted EPUB text exceeds the 50 MiB browser limit.');
      }
      chunks.push(clean);
    }
  }

  if (chunks.length === 0) {
    throw new Error('No readable text content found in this EPUB (DRM-protected books are unsupported).');
  }

  const text = chunks.join('\n\n');
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const base = sanitizeFilename(originalFilename.replace(/\.epub$/i, '')) || 'book';
  return {
    name: `${base}.txt`,
    text,
    size: blob.size,
    blob,
    blobUrl: URL.createObjectURL(blob),
    chapters: chunks.length,
  };
}
