import { describe, expect, it } from 'vitest';
import { formatPdfText } from './text';
describe('PDF text exports', () => {
  it('escapes HTML and CSV fields', () => {
    expect(formatPdfText(['<hello>'], 'html')).toContain('&lt;hello&gt;');
    expect(formatPdfText(['a"b'], 'csv')).toContain('"a""b"');
  });
  it('separates Markdown paragraphs', () => {
    expect(formatPdfText(['one','two'], 'markdown')).toBe('one' + String.fromCharCode(10,10) + 'two');
  });
});
