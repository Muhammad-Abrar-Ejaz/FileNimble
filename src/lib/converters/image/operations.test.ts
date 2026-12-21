import { describe, expect, it } from 'vitest';
import { rotateImageFile, watermarkImageFile, stripImageMetadata } from './operations';

function makeBlob(bytes: number[], type: string): Blob {
  return new Blob([new Uint8Array(bytes)], { type });
}

describe('image operations validation', () => {
  const invalidFile = makeBlob([0x01, 0x02, 0x03, 0x04, 0x05], 'image/png');
  const validPngHeader = makeBlob(
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d],
    'image/png'
  );

  it('rejects unsupported or corrupt files across rotate, watermark, and metadata removal', async () => {
    await expect(
      rotateImageFile(invalidFile, 'bad.png', { angle: 90 })
    ).rejects.toThrow(/unsupported or invalid/i);
    await expect(
      watermarkImageFile(invalidFile, 'bad.png', { text: 'SAMPLE', position: 'center' })
    ).rejects.toThrow(/unsupported or invalid/i);
    await expect(stripImageMetadata(invalidFile, 'bad.png')).rejects.toThrow(
      /unsupported or invalid/i
    );
  });

  it('rejects empty or excessively long watermark text before decoding', async () => {
    await expect(
      watermarkImageFile(validPngHeader, 'photo.png', { text: '   ', position: 'bottom-right' })
    ).rejects.toThrow(/1 and 100 characters/i);
    await expect(
      watermarkImageFile(validPngHeader, 'photo.png', {
        text: 'a'.repeat(101),
        position: 'tile',
      })
    ).rejects.toThrow(/1 and 100 characters/i);
  });
});
