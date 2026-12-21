import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { convertDocx } from './docx';
import { markdownToDocx } from './markdownDocx';

describe('Word conversions', () => {
  it('creates a readable Word document from Markdown', async () => {
    const blob = await markdownToDocx(new File([['# Hello', '', 'World'].join(String.fromCharCode(10))], 'note.md'));
    const file = new File([blob], 'note.docx');
    expect(await convertDocx(file, 'text')).toContain('Hello');
    expect(await convertDocx(file, 'markdown')).toContain('# Hello');
    expect(await convertDocx(file, 'html')).toContain('<h1>Hello</h1>');
  });
  it('rejects a missing document body', async () => {
    const zip = new JSZip();
    zip.file('other.txt', 'test');
    const bytes = await zip.generateAsync({type:'arraybuffer'});
    await expect(convertDocx(new File([bytes], 'bad.docx'), 'text')).rejects.toThrow('Word document body');
  });
});
