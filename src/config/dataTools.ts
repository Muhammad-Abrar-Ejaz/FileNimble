export interface DataToolConfig {
  slug: string;
  title: string;
  description: string;
  inputFormat: string;
  outputFormat: string;
  inputMime: string;
  outputMime: string;
  outputFilename: string;
  heading: string;
  explanation: string;
  limitations: string;
  steps: string[];
  faqs: { q: string; a: string }[];
  related: string[];
}

export const DATA_TOOLS: DataToolConfig[] = [
  {
    slug: 'csv-to-json',
    title: 'Convert CSV to JSON Online',
    description: 'Transform CSV and tabular data into clean, structured JSON in your browser with zero server uploads.',
    inputFormat: 'csv',
    outputFormat: 'json',
    inputMime: 'text/csv',
    outputMime: 'application/json',
    outputFilename: 'converted.json',
    heading: 'Instant, private CSV to JSON conversion',
    explanation: 'Parses standard comma, semicolon, tab, or pipe-separated CSV files into JSON arrays of objects. Automatically detects delimiters and preserves UTF-8 Unicode characters without uploading your data to any server.',
    limitations: 'Maximum file size: 10 MiB, up to 50,000 rows and 1,000 columns. Malformed CSV with unescaped quotes is rejected. UTF-8 character encoding is preferred.',
    steps: [
      'Select or drop your CSV file, or paste CSV text directly.',
      'Configure options such as delimiter auto-detection and data type coercion.',
      'Review the formatted JSON output and download or copy it instantly.'
    ],
    faqs: [
      { q: 'Is my CSV data uploaded to a server?', a: 'No. The conversion runs entirely inside your web browser using JavaScript. Your files never leave your computer.' },
      { q: 'How does it handle different delimiters?', a: 'The parser auto-detects standard delimiters (comma, semicolon, tab, pipe) or lets you select one explicitly.' },
      { q: 'Are numbers and booleans automatically parsed?', a: 'Yes. Numeric values, booleans (true/false), and nulls are converted to their native JSON types automatically.' },
      { q: 'What is the maximum CSV file size?', a: 'Files up to 10 MiB, 50,000 rows, and 1,000 columns are supported directly in your browser without signup.' }
    ],
    related: ['json-to-csv', 'csv-to-xlsx', 'json-to-yaml', 'json-to-xml']
  },
  {
    slug: 'json-to-csv',
    title: 'Convert JSON to CSV Online',
    description: 'Convert JSON arrays or objects into standard RFC 4180 CSV with built-in formula injection protection.',
    inputFormat: 'json',
    outputFormat: 'csv',
    inputMime: 'application/json',
    outputMime: 'text/csv',
    outputFilename: 'converted.csv',
    heading: 'Safe, private JSON to CSV conversion',
    explanation: 'Converts JSON arrays of objects or 2D arrays into standard spreadsheet-ready CSV format. Includes built-in spreadsheet formula injection prevention to protect against malicious payloads when opened in Excel or Google Sheets.',
    limitations: 'Maximum file size: 10 MiB. Maximum nesting depth of 5 levels is flattened automatically (e.g., user.address.city). Unsupported deeply recursive structures are rejected.',
    steps: [
      'Upload a JSON file or paste your JSON text.',
      'Review the auto-detected columns and formula injection safety toggle.',
      'Download your RFC 4180 compliant CSV file or copy the text.'
    ],
    faqs: [
      { q: 'How does formula injection protection work?', a: 'Cell values starting with dangerous formula prefixes (=, +, -, @, \\t, \\r) are automatically prefixed with a single quote (\') to prevent execution when opened in spreadsheet software.' },
      { q: 'How are nested objects handled?', a: 'Nested object keys are flattened using dot notation (for example, person.name), and arrays are represented as JSON strings.' },
      { q: 'Can I convert large JSON arrays?', a: 'Yes, up to 10 MiB of JSON data is safely processed in memory within your browser.' },
      { q: 'Is the CSV compatible with Excel and Google Sheets?', a: 'Yes. Output follows RFC 4180 UTF-8 CSV standards and opens cleanly in Excel, Google Sheets, and database importers.' }
    ],
    related: ['csv-to-json', 'json-to-xlsx', 'json-to-yaml', 'json-to-xml']
  },
  {
    slug: 'json-to-yaml',
    title: 'Convert JSON to YAML Online',
    description: 'Convert JSON configuration files into clean, readable YAML with syntax validation and browser-side privacy.',
    inputFormat: 'json',
    outputFormat: 'yaml',
    inputMime: 'application/json',
    outputMime: 'text/yaml',
    outputFilename: 'converted.yaml',
    heading: 'Clean, formatted YAML from JSON in seconds',
    explanation: 'Transforms JSON data into standard YAML format using the mature, safe yaml library. Indentation, types, lists, and nested objects are preserved with complete precision.',
    limitations: 'Maximum file size: 10 MiB. Maximum nesting depth: 25 levels to prevent recursive memory attacks.',
    steps: [
      'Upload a JSON file or paste JSON code into the editor.',
      'Click convert to generate clean, readable 2-space indented YAML.',
      'Download the .yaml file or copy the output directly.'
    ],
    faqs: [
      { q: 'Does this converter execute arbitrary YAML code?', a: 'No. The conversion uses strict safe parsing and stringification with all custom tags and code execution disabled.' },
      { q: 'Is my configuration data kept private?', a: 'Yes. Processing occurs 100% inside your browser session. No data is sent over the network.' },
      { q: 'What indentation does the YAML output use?', a: 'Output uses clean 2-space indentation for readability and compatibility with common DevOps and CI/CD tools.' },
      { q: 'What is the maximum file size and nesting depth?', a: 'JSON files up to 10 MiB and 25 nesting levels are supported locally with no account required.' }
    ],
    related: ['yaml-to-json', 'json-to-xml', 'json-to-csv', 'csv-to-json']
  },
  {
    slug: 'yaml-to-json',
    title: 'Convert YAML to JSON Online',
    description: 'Convert YAML configurations, Kubernetes manifests, and Docker Compose files to JSON safely in your browser.',
    inputFormat: 'yaml',
    outputFormat: 'json',
    inputMime: 'text/yaml',
    outputMime: 'application/json',
    outputFilename: 'converted.json',
    heading: 'Safe YAML to JSON transformation',
    explanation: 'Parses YAML files safely into standard JSON format. Ideal for translating Kubernetes manifests, CI/CD pipelines, and configuration files into JSON for APIs and programmatic workflows.',
    limitations: 'Maximum file size: 10 MiB. Recursion depth capped at 25 levels. Custom unsafe YAML tags and object instantiations are disallowed.',
    steps: [
      'Upload a YAML file or paste YAML text.',
      'Click convert to produce formatted JSON output.',
      'Copy the JSON or download the result.'
    ],
    faqs: [
      { q: 'Are multiple YAML documents supported?', a: 'Standard single documents and multi-item lists are fully supported.' },
      { q: 'Can I format or minify the resulting JSON?', a: 'Yes. Output is neatly formatted with 2-space indentation by default for easy inspection.' },
      { q: 'Does it work with Kubernetes and Docker Compose YAML?', a: 'Yes. Standard single-document manifests and Compose configs convert cleanly to JSON in your browser.' },
      { q: 'Are my YAML files uploaded anywhere?', a: 'No. Parsing and conversion run entirely in browser memory with zero server uploads.' }
    ],
    related: ['json-to-yaml', 'json-to-xml', 'json-to-csv', 'xml-to-json']
  },
  {
    slug: 'json-to-xml',
    title: 'Convert JSON to XML Online',
    description: 'Transform JSON data into well-formed XML documents with customizable root tags and browser privacy.',
    inputFormat: 'json',
    outputFormat: 'xml',
    inputMime: 'application/json',
    outputMime: 'application/xml',
    outputFilename: 'converted.xml',
    heading: 'Well-formed XML generation from JSON',
    explanation: 'Generates valid XML with XML declaration (<?xml version="1.0" encoding="UTF-8"?>), proper attribute formatting, and clean tag indentation from arbitrary JSON structures.',
    limitations: 'Maximum file size: 10 MiB. JSON keys must be valid XML tag names or will be normalized. Maximum nesting depth: 25 levels.',
    steps: [
      'Upload your JSON file or paste JSON text.',
      'Configure the root XML element name if desired.',
      'Download your well-formed XML file or copy it to clipboard.'
    ],
    faqs: [
      { q: 'What root element is used?', a: 'If your JSON does not have a single top-level key, elements are wrapped in a standard <root> container.' },
      { q: 'How are JSON arrays represented in XML?', a: 'Array elements are wrapped in repeated <item> child tags under their parent container.' },
      { q: 'Can I customize the root XML tag name?', a: 'Yes. Choose your own root element name before converting, or keep the default <root> wrapper.' },
      { q: 'Is my JSON data kept private?', a: 'Yes. Everything is validated and converted locally in your browser with no server uploads.' }
    ],
    related: ['xml-to-json', 'json-to-yaml', 'json-to-csv', 'yaml-to-json']
  },
  {
    slug: 'xml-to-json',
    title: 'Convert XML to JSON Online',
    description: 'Convert XML documents to JSON with strict XXE protection and Billion Laughs defense in your browser.',
    inputFormat: 'xml',
    outputFormat: 'json',
    inputMime: 'application/xml',
    outputMime: 'application/json',
    outputFilename: 'converted.json',
    heading: 'Hardened, secure XML to JSON conversion',
    explanation: 'Parses XML documents into JSON objects while strictly blocking XML External Entity (XXE) attacks, external DTD fetching, and recursive entity expansion bombs.',
    limitations: 'Maximum file size: 10 MiB. External entity references (SYSTEM, PUBLIC, remote DTDs) are strictly blocked for security. Malformed XML tags will trigger an error.',
    steps: [
      'Select or drop your XML file, or paste XML text.',
      'Our security engine verifies that no external entities or expansion bombs exist.',
      'Inspect the converted JSON and download or copy the result.'
    ],
    faqs: [
      { q: 'How does FileNimble protect against XXE attacks?', a: 'Our parser disables all external entity resolution and actively inspects documents to reject any <!DOCTYPE or <!ENTITY declarations referencing external resources.' },
      { q: 'Are XML attributes preserved?', a: 'Yes. Attributes are parsed and stored with the standard @_ prefix in the JSON structure.' },
      { q: 'What happens if the XML is malformed?', a: 'Invalid or unclosed tags are rejected with a clear error message instead of returning broken JSON.' },
      { q: 'Are XML files uploaded to a server?', a: 'No. Hardened XML parsing runs directly in your browser memory with zero server uploads.' }
    ],
    related: ['json-to-xml', 'json-to-yaml', 'xml-to-csv', 'json-to-csv']
  },
  {
    slug: 'markdown-to-html',
    title: 'Convert Markdown to HTML Online',
    description: 'Convert GitHub Flavored Markdown (GFM) into clean HTML with table support and XSS sanitization.',
    inputFormat: 'md',
    outputFormat: 'html',
    inputMime: 'text/markdown',
    outputMime: 'text/html',
    outputFilename: 'document.html',
    heading: 'Instant, secure Markdown to HTML conversion',
    explanation: 'Renders Markdown text, headings, tables, task lists, code blocks, and blockquotes into clean, sanitized HTML. Includes automatic script and iframe neutralization to protect against XSS.',
    limitations: 'Maximum file size: 10 MiB. Executable JavaScript and hostile event handlers are stripped. Output can be saved as a complete standalone HTML document with responsive styling or as a body fragment.',
    steps: [
      'Upload a Markdown file (.md) or paste Markdown content.',
      'View the real-time HTML preview and source code.',
      'Download the self-contained HTML file or copy the HTML markup.'
    ],
    faqs: [
      { q: 'Is GitHub Flavored Markdown (GFM) supported?', a: 'Yes. Tables, strikethrough, autolinks, code blocks, and task lists are fully supported.' },
      { q: 'Does the output include styling?', a: 'You can choose to download a complete HTML5 document with clean, responsive typography or copy the raw HTML snippet.' },
      { q: 'Does it strip unsafe scripts and inline handlers?', a: 'Yes. Executable JavaScript, iframes, and hostile event handlers are sanitized to help protect against XSS.' },
      { q: 'Are my Markdown files uploaded anywhere?', a: 'No. Rendering and sanitization run completely inside your browser with no account required.' }
    ],
    related: ['html-to-markdown', 'markdown-to-pdf', 'markdown-to-docx', 'docx-to-markdown']
  },
  {
    slug: 'html-to-markdown',
    title: 'Convert HTML to Markdown Online',
    description: 'Convert HTML documents and web snippets into clean, readable GitHub Flavored Markdown in your browser.',
    inputFormat: 'html',
    outputFormat: 'md',
    inputMime: 'text/html',
    outputMime: 'text/markdown',
    outputFilename: 'document.md',
    heading: 'Clean HTML to Markdown conversion',
    explanation: 'Converts HTML tags (headings, paragraphs, bold, italic, code blocks, blockquotes, lists, links) into clean Markdown syntax using the Turndown conversion engine.',
    limitations: 'Maximum file size: 10 MiB. Complex interactive elements (forms, canvas, scripts) are omitted. Standard document text and formatting are preserved.',
    steps: [
      'Upload an HTML file or paste HTML markup.',
      'The converter cleans up tags and produces standard Markdown syntax.',
      'Copy the Markdown text or download the .md file.'
    ],
    faqs: [
      { q: 'Can I paste HTML copied from websites or emails?', a: 'Yes. You can paste HTML snippets directly into the editor and convert them to clean Markdown immediately.' },
      { q: 'Are image tags and links preserved?', a: 'Yes. Standard image and anchor tags are converted to Markdown image and link syntax.' },
      { q: 'Does it support converting HTML tables and lists?', a: 'Yes. Headings, ordered and unordered lists, blockquotes, code blocks, and standard markup convert cleanly.' },
      { q: 'Is my HTML kept private in the browser?', a: 'Yes. Conversion runs locally using JavaScript with zero server uploads and no signup required.' }
    ],
    related: ['markdown-to-html', 'markdown-to-pdf', 'markdown-to-docx', 'docx-to-markdown']
  },
  {
    slug: 'csv-to-tsv',
    title: 'Convert CSV to TSV Online',
    description: 'Convert comma-separated values (CSV) into tab-separated values (TSV) directly in your browser with zero server uploads.',
    inputFormat: 'csv',
    outputFormat: 'tsv',
    inputMime: 'text/csv',
    outputMime: 'text/tab-separated-values',
    outputFilename: 'converted.tsv',
    heading: 'Instant, private CSV to TSV conversion',
    explanation: 'Converts comma-delimited tabular records into clean, tab-delimited text. Automatically detects input delimiters and handles quotes, multiline fields, and Unicode characters locally in your browser.',
    limitations: 'Maximum file size: 10 MiB, up to 50,000 rows and 1,000 columns. Embedded tab characters in fields are normalized to spaces so that tab columns remain intact.',
    steps: [
      'Upload a CSV file or paste your CSV content directly.',
      'Configure auto-detection or select your source delimiter.',
      'Download your converted TSV file or copy the text to your clipboard.'
    ],
    faqs: [
      { q: 'Is my data uploaded to any server?', a: 'No. The conversion runs entirely on your device inside your web browser. FileNimble does not upload your files for this conversion.' },
      { q: 'How are embedded tabs in CSV values handled?', a: 'Because tabs serve as column delimiters in TSV, embedded tab characters within values are safely replaced with spaces to prevent column misalignment.' },
      { q: 'Can I paste CSV directly from Excel or Google Sheets?', a: 'Yes. You can paste spreadsheet text directly into the text editor tab and convert it to TSV instantly.' },
      { q: 'What is the maximum CSV file size supported?', a: 'Files up to 10 MiB, 50,000 rows, and 1,000 columns can be converted directly in your browser without creating an account.' }
    ],
    related: ['tsv-to-csv', 'csv-to-json', 'json-to-csv', 'xml-to-csv']
  },
  {
    slug: 'tsv-to-csv',
    title: 'Convert TSV to CSV Online',
    description: 'Transform tab-separated values (TSV) into standard RFC 4180 CSV with automatic formula injection protection.',
    inputFormat: 'tsv',
    outputFormat: 'csv',
    inputMime: 'text/tab-separated-values',
    outputMime: 'text/csv',
    outputFilename: 'converted.csv',
    heading: 'Accurate, private TSV to CSV conversion',
    explanation: 'Parses tab-separated values and converts them to standard RFC 4180 compliant comma-separated values. Cells containing commas, quotes, or newlines are automatically quoted, and formula injection prefixes are neutralized.',
    limitations: 'Maximum file size: 10 MiB, up to 50,000 rows and 1,000 columns. Lines with inconsistent column counts are safely parsed with padding or trimming.',
    steps: [
      'Select a TSV file or paste your tab-separated text.',
      'Verify formula injection protection and formatting options.',
      'Download the standard CSV file or copy the formatted text.'
    ],
    faqs: [
      { q: 'Does TSV to CSV protect against spreadsheet formula injection?', a: 'Yes. Cells starting with dangerous characters (=, +, -, @) are automatically prefixed with a single quote to prevent code execution when opened in Excel or Google Sheets.' },
      { q: 'Are my files uploaded to FileNimble servers?', a: 'No. The conversion runs locally in your browser; FileNimble does not upload the selected file for this conversion.' },
      { q: 'How are fields with commas formatted in the CSV output?', a: 'Any field containing a comma, quotation mark, or newline is automatically enclosed in double quotes according to the RFC 4180 standard.' },
      { q: 'What is the maximum TSV file size supported?', a: 'Files up to 10 MiB, 50,000 rows, and 1,000 columns are converted in browser memory with no signup required.' }
    ],
    related: ['csv-to-tsv', 'csv-to-json', 'json-to-csv', 'html-table-to-csv']
  },
  {
    slug: 'html-table-to-csv',
    title: 'Convert HTML Table to CSV Online',
    description: 'Extract data tables from HTML documents or web snippets into clean, standard CSV format in your browser.',
    inputFormat: 'html',
    outputFormat: 'csv',
    inputMime: 'text/html',
    outputMime: 'text/csv',
    outputFilename: 'table.csv',
    heading: 'Extract structured data from HTML tables',
    explanation: 'Finds and extracts tabular data from HTML table elements (table, tr, th, td). Automatically cleans nested markup, decodes HTML entities, and formats rows as RFC 4180 CSV with formula injection prevention.',
    limitations: 'Maximum file size: 10 MiB, up to 50,000 rows. Extracts the primary table found in the HTML snippet. Nested tables within table cells are flattened to text.',
    steps: [
      'Upload an HTML file or paste raw HTML markup containing a table.',
      'The parser automatically locates table rows, cleans tags, and formats cells.',
      'Download the extracted CSV spreadsheet or copy the results.'
    ],
    faqs: [
      { q: 'Can I paste HTML copied from Developer Tools (Inspect Element)?', a: 'Yes. You can copy an outerHTML table element directly from your browser developer tools and paste it into the editor.' },
      { q: 'Does it support both table headers (th) and data cells (td)?', a: 'Yes. Header rows (th) become the header row in the CSV output, and data cells (td) become the data rows.' },
      { q: 'Is my HTML transmitted to any server?', a: 'No. The extraction runs entirely in your local browser using client-side DOM parsing. Your data is not uploaded.' },
      { q: 'What happens if an HTML snippet contains multiple tables?', a: 'The converter extracts the primary table found in the snippet and formats it as RFC 4180 CSV, flattening nested table cells to plain text.' }
    ],
    related: ['html-to-markdown', 'csv-to-json', 'csv-to-tsv', 'xml-to-csv']
  },
  {
    slug: 'xml-to-csv',
    title: 'Convert XML to CSV Online',
    description: 'Transform XML records and tabular data structures into clean RFC 4180 CSV spreadsheets locally in your browser.',
    inputFormat: 'xml',
    outputFormat: 'csv',
    inputMime: 'application/xml',
    outputMime: 'text/csv',
    outputFilename: 'converted.csv',
    heading: 'Secure, client-side XML to CSV conversion',
    explanation: 'Parses XML documents, detects repeating entity nodes and attributes, and flattens them into a clean CSV spreadsheet. Includes strict preflight checks against XML External Entity (XXE) and recursive entity expansion attacks.',
    limitations: 'Maximum file size: 10 MiB, up to 50,000 rows. External DTDs, SYSTEM entities, and excessive recursion are blocked. Complex nested sub-objects are serialized as text values.',
    steps: [
      'Upload an XML file or paste your XML markup.',
      'The parser scans the structure, checks security, and extracts tabular records.',
      'Download your RFC 4180 CSV document or copy the text.'
    ],
    faqs: [
      { q: 'How does it protect against XML External Entity (XXE) vulnerabilities?', a: 'External entity declarations, SYSTEM/PUBLIC external DTDs, and recursive entity definitions are blocked during security preflight to guarantee safety.' },
      { q: 'Are XML attributes converted into columns?', a: 'Yes. Both element attributes and child elements are mapped to spreadsheet columns in the CSV output.' },
      { q: 'Is my XML data uploaded to any server?', a: 'No. All parsing and conversion takes place entirely inside your web browser. FileNimble does not upload your files for this conversion.' },
      { q: 'What is the maximum XML file size supported?', a: 'XML files up to 10 MiB and 50,000 rows can be converted locally in your browser with formula injection protection enabled by default.' }
    ],
    related: ['xml-to-json', 'json-to-xml', 'json-to-csv', 'csv-to-json']
  }
];

export function getDataToolBySlug(slug: string): DataToolConfig | undefined {
  return DATA_TOOLS.find(t => t.slug === slug);
}
