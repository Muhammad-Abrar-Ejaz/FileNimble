import { describe, expect, it } from 'vitest';
import { sanitizeSvg, MAX_SVG_BYTES } from './svg';
import { isIcoBytes, parseIcoFrames, encodePngEntriesToIco } from './ico';

describe('SVG sanitizer', () => {
  it('accepts valid SVG and extracts dimensions from viewBox', () => {
    const svg = '<svg viewBox="0 0 240 120"><rect width="240" height="120" fill="#2563eb"/></svg>';
    const result = sanitizeSvg(svg);
    expect(result.width).toBe(240);
    expect(result.height).toBe(120);
    expect(result.strippedCount).toBe(0);
    expect(result.markup).toContain('xmlns="http://www.w3.org/2000/svg"');
  });

  it('strips scripts, event handlers, foreignObject, and external URLs', () => {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" onload="alert(1)">
        <script>alert('xss')</script>
        <foreignObject width="100" height="100"><div xmlns="http://www.w3.org/1999/xhtml">bad</div></foreignObject>
        <image href="https://evil.example/track.png" width="10" height="10"/>
        <circle cx="50" cy="50" r="40" style="fill: url(https://evil.example/bg.png)" onclick="x()" />
      </svg>
    `;
    const result = sanitizeSvg(svg);
    expect(result.strippedCount).toBeGreaterThanOrEqual(5);
    expect(result.markup.toLowerCase()).not.toContain('<script');
    expect(result.markup.toLowerCase()).not.toContain('foreignobject');
    expect(result.markup.toLowerCase()).not.toContain('onload');
    expect(result.markup.toLowerCase()).not.toContain('onclick');
    expect(result.markup.toLowerCase()).not.toContain('evil.example');
  });

  it('preserves safe internal #fragment references', () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50"><defs><linearGradient id="g"/></defs><rect fill="url(#g)" width="50" height="50"/></svg>';
    const result = sanitizeSvg(svg);
    expect(result.strippedCount).toBe(0);
    expect(result.markup).toContain('url(#g)');
  });

  it('rejects DOCTYPE/ENTITY, empty, oversized, and non-SVG input', () => {
    expect(() => sanitizeSvg('')).toThrow(/empty/i);
    expect(() => sanitizeSvg('<!DOCTYPE svg [<!ENTITY a "x">]><svg/>')).toThrow(/DOCTYPE|ENTITY/i);
    expect(() => sanitizeSvg('<html><body>hi</body></html>')).toThrow(/svg/i);
    expect(() => sanitizeSvg('x'.repeat(MAX_SVG_BYTES + 1))).toThrow(/5 MiB/i);
  });
});

describe('ICO encoder and parser', () => {
  const minimalPng = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);

  it('encodes multi-size PNG entries into a valid ICO and parses them back', () => {
    const ico = encodePngEntriesToIco([
      { width: 16, height: 16, pngBytes: minimalPng },
      { width: 256, height: 256, pngBytes: minimalPng },
    ]);
    expect(isIcoBytes(ico)).toBe(true);
    const frames = parseIcoFrames(
      ico.buffer.slice(ico.byteOffset, ico.byteOffset + ico.byteLength) as ArrayBuffer
    );
    expect(frames).toHaveLength(2);
    expect(frames[0].width).toBe(16);
    expect(frames[0].isPng).toBe(true);
    expect(frames[1].width).toBe(256);
    expect(frames[1].height).toBe(256);
    expect(frames[1].isPng).toBe(true);
  });

  it('rejects corrupt or out-of-bounds ICO headers', () => {
    const badHeader = new Uint8Array([1, 2, 3, 4, 5, 6]);
    expect(isIcoBytes(badHeader)).toBe(false);
    expect(() => parseIcoFrames(badHeader.buffer)).toThrow(/ICO header/i);

    // Valid header claiming 1 frame with truncated directory
    const truncated = new Uint8Array([0, 0, 1, 0, 1, 0, 16, 16]);
    expect(() => parseIcoFrames(truncated.buffer)).toThrow(/truncated/i);

    // Valid directory pointing past EOF
    const oob = new Uint8Array(22);
    oob[2] = 1;
    oob[4] = 1;
    const view = new DataView(oob.buffer);
    view.setUint32(14, 100, true); // size
    view.setUint32(18, 22, true); // offset
    expect(() => parseIcoFrames(oob.buffer)).toThrow(/invalid offset or size/i);
  });

  it('rejects invalid ICO entry dimensions', () => {
    expect(() =>
      encodePngEntriesToIco([{ width: 512, height: 512, pngBytes: minimalPng }])
    ).toThrow(/256/i);
    expect(() => encodePngEntriesToIco([])).toThrow(/1 and 6/i);
  });
});
