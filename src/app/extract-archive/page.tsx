import { toolMetadata } from '@/lib/seo';
import { ToolPageSeo } from '@/components/seo/PageSeo';
import { WhyFileNimble } from '@/components/seo/WhyFileNimble';
import { getToolBySlug } from '@/lib/registry';
import { RelatedTools } from '@/components/tools/RelatedTools';
import { AdSlot } from '@/components/ads';
import { ArchiveUtilityClient } from '@/components/converter/archive/ArchiveUtilityClient';

export const metadata = toolMetadata('extract-archive');

export default function Page() {
  const tool = getToolBySlug('extract-archive')!;
  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 py-10 sm:px-6">
      <ToolPageSeo slug="extract-archive" />
      <ArchiveUtilityClient
        mode="extract-archive"
        title="Extract ZIP Archive"
        description="Safely inspect and extract files from standard ZIP archives directly in your browser with zip-slip and zip-bomb protections."
        limitsText="Limit: ZIP format only, up to 50 MiB archive, 200 entries, and 100 MiB uncompressed total."
      />
      <AdSlot placement="tool-after-converter" format="horizontal" tool={tool} />
      <WhyFileNimble mode="client" toolLabel="Extract Archive" />
      <RelatedTools tool={tool} />
    </div>
  );
}
