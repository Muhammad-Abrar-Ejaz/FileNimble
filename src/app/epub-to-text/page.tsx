import { toolMetadata } from '@/lib/seo';
import { ToolPageSeo } from '@/components/seo/PageSeo';
import { WhyFileNimble } from '@/components/seo/WhyFileNimble';
import { getToolBySlug } from '@/lib/registry';
import { RelatedTools } from '@/components/tools/RelatedTools';
import { AdSlot } from '@/components/ads';
import { ArchiveUtilityClient } from '@/components/converter/archive/ArchiveUtilityClient';

export const metadata = toolMetadata('epub-to-text');

export default function Page() {
  const tool = getToolBySlug('epub-to-text')!;
  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 py-10 sm:px-6">
      <ToolPageSeo slug="epub-to-text" />
      <ArchiveUtilityClient
        mode="epub-to-text"
        title="EPUB to Text Converter"
        description="Extract readable plain text in chapter order from DRM-free EPUB ebooks directly inside your browser."
        limitsText="Limit: 1 unencrypted EPUB up to 50 MiB. DRM-protected books are unsupported."
      />
      <AdSlot placement="tool-after-converter" format="horizontal" tool={tool} />
      <WhyFileNimble mode="client" toolLabel="EPUB to Text" />
      <RelatedTools tool={tool} />
    </div>
  );
}
