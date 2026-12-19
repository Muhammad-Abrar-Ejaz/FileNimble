import Link from 'next/link';
import { availableFormats, formatGuides, toolsForFormat } from '@/config/formats';
import { pageMetadata } from '@/lib/seo';
import { Breadcrumbs } from '@/components/seo/PageSeo';
import { AdSlot } from '@/components/ads';
import { JsonLd, pageGraph } from '@/lib/jsonld';

export const metadata = pageMetadata('/formats', 'File Format Guides and Converters | FileNimble', 'Find available converters by format and learn the practical differences between PDF, images, documents and structured data.');
export default function FormatsPage() {
  const jsonLdData = pageGraph({
    path: '/formats',
    type: 'WebPage',
    name: 'File Format Guides and Converters | FileNimble',
    description: 'Find available converters by format and learn the practical differences between PDF, images, documents and structured data.',
    crumbLabel: 'Formats',
  });

  return <div className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6">
    <JsonLd data={jsonLdData} />
    <Breadcrumbs items={[{ name: 'Home', path: '/' }, { name: 'Formats', path: '/formats' }]} emitJsonLd={false} />
    <h1 className="text-3xl font-bold">File Format Guides and Available Converters</h1>
    <p className="max-w-3xl text-text-muted leading-relaxed">Choose a file format to understand compression behavior, transparency, and practical limits before you convert. Each guide links directly to the live FileNimble PDF, image, data, and archive tools that accept or produce that format — with browser-side vs temporary server processing clearly labelled on every tool.</p>
    <ul className="grid gap-5 sm:grid-cols-2">{availableFormats().map(format => <li key={format} className="rounded-2xl border border-border-subtle bg-surface p-6 space-y-3"><h2 className="text-xl font-semibold"><Link className="underline" href={`/formats/${format}`}>{formatGuides[format].name}</Link></h2><p>{formatGuides[format].summary}</p><p className="text-sm text-text-muted">{toolsForFormat(format).length} available tools</p></li>)}</ul>
    <AdSlot placement="formats-bottom" format="horizontal" />
  </div>;
}
