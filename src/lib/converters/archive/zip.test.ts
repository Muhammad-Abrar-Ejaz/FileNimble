import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import {
  isSafeArchiveEntryPath,
  createZipArchive,
  extractZipArchive,
  extractEpubToText,
} from './zip';

describe('archive & epub utilities', () => {
  it('validates safe archive entry paths and rejects zip-slip', () => {
    expect(isSafeArchiveEntryPath('folder/file.txt')).toBe(true);
    expect(isSafeArchiveEntryPath('../secret.txt')).toBe(false);
    expect(isSafeArchiveEntryPath('/etc/passwd')).toBe(false);
    expect(isSafeArchiveEntryPath('C:\\Windows\\win.ini')).toBe(false);
    expect(isSafeArchiveEntryPath('a/../../b.txt')).toBe(false);
    expect(isSafeArchiveEntryPath('bad\0name.txt')).toBe(false);
  });

  it('creates a ZIP archive with deduplicated filenames and extracts it back', async () => {
    const f1 = new File(['hello'], 'note.txt', { type: 'text/plain' });
    const f2 = new File(['world'], 'note.txt', { type: 'text/plain' });

    const created = await createZipArchive([f1, f2], 'bundle.zip', 6);
    expect(created.name).toBe('bundle.zip');
    expect(created.fileCount).toBe(2);

    const extracted = await extractZipArchive(created.blob, created.name);
    expect(extracted).toHaveLength(2);
    expect(extracted.map((e) => e.safeFilename).sort()).toEqual(['note-1.txt', 'note.txt']);
    expect(await extracted[0].blob.text()).toBe('hello');
    expect(await extracted[1].blob.text()).toBe('world');

    URL.revokeObjectURL(created.blobUrl);
    extracted.forEach((e) => URL.revokeObjectURL(e.blobUrl));
  });

  it('rejects zip archives containing path traversal entries', async () => {
    const badZip = new JSZip();
    badZip.file('../evil.txt', 'pwned');
    const blob = await badZip.generateAsync({ type: 'blob' });
    await expect(extractZipArchive(blob, 'evil.zip')).rejects.toThrow(/unsafe path/i);
  });

  it('extracts plain text chapters in spine order from a minimal EPUB', async () => {
    const epub = new JSZip();
    epub.file('mimetype', 'application/epub+zip');
    epub.file(
      'META-INF/container.xml',
      `<?xml version="1.0"?>
      <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
        <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
      </container>`
    );
    epub.file(
      'OEBPS/content.opf',
      `<?xml version="1.0"?>
      <package xmlns="http://www.idpf.org/2007/opf" version="2.0">
        <manifest>
          <item id="c1" href="ch1.xhtml" media-type="application/xhtml+xml"/>
          <item id="c2" href="ch2.xhtml" media-type="application/xhtml+xml"/>
        </manifest>
        <spine>
          <itemref idref="c1"/>
          <itemref idref="c2"/>
        </spine>
      </package>`
    );
    epub.file(
      'OEBPS/ch1.xhtml',
      '<html><head><style>body{}</style></head><body><h1>Chapter One</h1><p>Hello &amp; welcome.</p><script>bad()</script></body></html>'
    );
    epub.file('OEBPS/ch2.xhtml', '<html><body><h2>Chapter Two</h2><p>The end.</p></body></html>');

    const epubBlob = await epub.generateAsync({ type: 'blob' });
    const res = await extractEpubToText(epubBlob, 'sample.epub');
    expect(res.name).toBe('sample.txt');
    expect(res.chapters).toBe(2);
    expect(res.text).toContain('Chapter One');
    expect(res.text).toContain('Hello & welcome.');
    expect(res.text).toContain('Chapter Two');
    expect(res.text).not.toContain('bad()');
    URL.revokeObjectURL(res.blobUrl);
  });
});
