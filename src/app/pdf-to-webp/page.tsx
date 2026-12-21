import { toolMetadata } from '@/lib/seo';
import { ToolPageSeo } from '@/components/seo/PageSeo';
import { WhyFileNimble } from '@/components/seo/WhyFileNimble';
import { getToolBySlug } from '@/lib/registry';
import { RelatedTools } from '@/components/tools/RelatedTools';
import { AdSlot } from '@/components/ads';
import { PdfUtilityClient } from '@/components/converter/pdf/PdfUtilityClient';

export const metadata = toolMetadata('pdf-to-webp');

export default function Page() {
  const tool = getToolBySlug('pdf-to-webp')!;
  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 py-10 sm:px-6">
      <ToolPageSeo slug="pdf-to-webp" />
      <PdfUtilityClient
        mode="pdf-to-webp"
        title="PDF to WebP Converter"
        description="Render PDF pages to modern, lightweight WebP images directly in your browser with selectable DPI and quality."
        limitsText="Limit: 1 unencrypted PDF up to 25 MiB; up to 40 rendered pages per run (72 or 144 DPI)."
      />
      <AdSlot placement="tool-after-converter" format="horizontal" tool={tool} />
      <WhyFileNimble mode="client" toolLabel="PDF to WebP" />
      <RelatedTools tool={tool} />
    </div>
  );
}
