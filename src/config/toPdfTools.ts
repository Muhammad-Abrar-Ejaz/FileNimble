export type ToPdfMode = 'svg-to-pdf' | 'txt-to-pdf' | 'markdown-to-pdf' | 'csv-to-pdf';

export interface ToPdfToolConfig {
  slug: ToPdfMode;
  title: string;
  description: string;
  limitsText: string;
  acceptExtensions: string[];
  maxFileBytes: number;
  heading: string;
  explanation: string;
  limitations: string;
  steps: string[];
  faqs: Array<{ q: string; a: string }>;
  related: string[];
}

export const TO_PDF_TOOLS: ToPdfToolConfig[] = [
  {
    slug: 'svg-to-pdf',
    title: 'SVG to PDF Converter',
    description:
      'Sanitize and convert vector SVG graphics into clean PDF pages directly inside your browser.',
    limitsText: 'Limit: 1 SVG file, up to 5 MiB. Rasterized via Canvas before PDF embedding.',
    acceptExtensions: ['svg'],
    maxFileBytes: 5 * 1024 * 1024,
    heading: 'Safe SVG-to-PDF conversion without server uploads',
    explanation:
      'Sanitizes your SVG XML (stripping scripts, foreignObject elements, and external URLs), renders it at high resolution onto an HTML5 Canvas, and embeds it cleanly into a PDF page using pdf-lib.',
    limitations:
      'Output embeds a rasterized PNG inside the PDF rather than editable vector paths. External web fonts and remote image references are blocked during sanitization.',
    steps: [
      'Select or drop your SVG file (max 5 MiB).',
      'Choose page size (Fit, A4, or Letter), orientation, and raster scale.',
      'Convert locally and download your PDF.',
    ],
    faqs: [
      {
        q: 'Does SVG to PDF preserve transparency?',
        a: 'Yes. The sanitized SVG is rendered to a transparent PNG before embedding onto the white PDF page.',
      },
      {
        q: 'Is the text inside the PDF selectable?',
        a: 'No. Because the SVG is safely rasterized through the browser canvas before embedding, the result is an image-based PDF page.',
      },
      {
        q: 'Are scripts inside SVGs executed?',
        a: 'No. Scripts, event handlers, DOCTYPE/ENTITY declarations, and external links are removed or rejected before rendering.',
      },
      {
        q: 'Are my SVG files uploaded anywhere?',
        a: 'No. Conversion runs entirely in your browser.',
      },
    ],
    related: ['svg-to-png', 'svg-to-jpg', 'image-to-pdf', 'merge-pdf'],
  },
  {
    slug: 'txt-to-pdf',
    title: 'TXT to PDF Converter',
    description:
      'Turn plain text (.txt) files into clean, paginated PDF documents with selectable text in your browser.',
    limitsText: 'Limit: 1 TXT file up to 2 MiB, max 200 output pages.',
    acceptExtensions: ['txt'],
    maxFileBytes: 2 * 1024 * 1024,
    heading: 'Fast plain text to paginated PDF layout',
    explanation:
      'Wraps paragraphs cleanly to your chosen page size (A4 or Letter), margins, and font size using standard Helvetica PDF typography, producing crisp, selectable, lightweight PDF documents.',
    limitations:
      'Uses standard PDF WinAnsi fonts (ASCII and Western Latin characters). Unsupported Unicode characters (such as CJK or emoji) are replaced with "?" and reported after conversion.',
    steps: [
      'Select a .txt file (up to 2 MiB).',
      'Choose A4 or Letter page size, font size, and margins.',
      'Generate and download your PDF.',
    ],
    faqs: [
      {
        q: 'Will text in the generated PDF be selectable and searchable?',
        a: 'Yes. Text is written as native PDF text operators, not images.',
      },
      {
        q: 'How are long lines handled?',
        a: 'Lines wrap automatically to fit within your selected page margins, and very long tokens break safely across lines.',
      },
      {
        q: 'What happens to emoji or non-Latin characters?',
        a: 'Standard PDF fonts only cover ASCII/Western Latin glyphs. Any unsupported characters are replaced with "?" and counted in the summary.',
      },
      {
        q: 'Does my text file stay private?',
        a: 'Yes. PDF generation runs locally in your browser.',
      },
    ],
    related: ['markdown-to-pdf', 'csv-to-pdf', 'merge-pdf', 'page-numbers-pdf'],
  },
  {
    slug: 'markdown-to-pdf',
    title: 'Markdown to PDF Converter',
    description:
      'Convert Markdown (.md) notes and documentation into structured, paginated PDFs directly in your browser.',
    limitsText: 'Limit: 1 Markdown file up to 2 MiB, max 200 output pages.',
    acceptExtensions: ['md', 'markdown', 'txt'],
    maxFileBytes: 2 * 1024 * 1024,
    heading: 'Clean Markdown formatting with zero untrusted HTML execution',
    explanation:
      'Parses Markdown headings, paragraphs, bullet and numbered lists, blockquotes, horizontal rules, and fenced code blocks into native PDF typography without executing raw HTML or scripts.',
    limitations:
      'Images, complex GFM tables, and custom CSS styling are not rendered in this pure-browser layout. Non-WinAnsi characters are replaced with "?".',
    steps: [
      'Select or drop a .md or .markdown file (up to 2 MiB).',
      'Pick A4 or Letter page size and margins.',
      'Convert and download your structured PDF.',
    ],
    faqs: [
      {
        q: 'Does Markdown to PDF execute embedded HTML or JavaScript?',
        a: 'No. It walks the safe Markdown token tree directly and writes native PDF text elements without rendering raw HTML.',
      },
      {
        q: 'Are code blocks formatted cleanly?',
        a: 'Yes. Fenced code blocks are rendered in a monospace Courier font with indentation.',
      },
      {
        q: 'Are headings and lists preserved?',
        a: 'Yes. H1–H6 headings use scaled bold typography, and ordered/unordered lists retain numbering and bullets.',
      },
      {
        q: 'Are files uploaded to any server?',
        a: 'No. Everything runs locally in your browser.',
      },
    ],
    related: ['txt-to-pdf', 'markdown-to-html', 'csv-to-pdf', 'merge-pdf'],
  },
  {
    slug: 'csv-to-pdf',
    title: 'CSV to PDF Converter',
    description:
      'Convert CSV spreadsheets into readable, paginated PDF tables with repeating headers right in your browser.',
    limitsText: 'Limit: 1 CSV file up to 5 MiB, 2,000 rows, 20 columns, 200 pages.',
    acceptExtensions: ['csv', 'tsv'],
    maxFileBytes: 5 * 1024 * 1024,
    heading: 'Turn tabular CSV exports into shareable PDF tables',
    explanation:
      'Automatically chooses landscape orientation for wider tables (over 6 columns), repeats the header row on every new page, and formats cells into clean bordered rows.',
    limitations:
      'Supports up to 2,000 rows and 20 columns. Very long cell values are truncated with an ellipsis to keep columns aligned. Non-WinAnsi characters are replaced with "?".',
    steps: [
      'Select or drop a CSV file (up to 5 MiB).',
      'Choose A4 or Letter and portrait/landscape orientation.',
      'Generate and download your PDF table.',
    ],
    faqs: [
      {
        q: 'Does CSV to PDF repeat the header row on every page?',
        a: 'Yes. The first row is styled as a shaded bold header and repeated at the top of each continuation page.',
      },
      {
        q: 'What if my CSV has many columns?',
        a: 'Auto orientation switches to landscape when there are more than 6 columns and scales font size down to fit up to 20 columns.',
      },
      {
        q: 'Is CSV parsing done locally?',
        a: 'Yes. Your spreadsheet data stays in your browser and is never uploaded.',
      },
      {
        q: 'What if a cell contains very long text?',
        a: 'To preserve table alignment across rows, cells wider than their column width are safely truncated with an ellipsis.',
      },
    ],
    related: ['txt-to-pdf', 'markdown-to-pdf', 'csv-to-json', 'csv-to-tsv'],
  },
];

export function getToPdfToolBySlug(slug: string): ToPdfToolConfig | undefined {
  return TO_PDF_TOOLS.find((t) => t.slug === slug);
}
