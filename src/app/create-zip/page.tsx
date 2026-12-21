import { toolMetadata } from '@/lib/seo';
import { ToolPageSeo } from '@/components/seo/PageSeo';
import { WhyFileNimble } from '@/components/seo/WhyFileNimble';
import { getToolBySlug } from '@/lib/registry';
import { RelatedTools } from '@/components/tools/RelatedTools';
import { AdSlot } from '@/components/ads';
import { ArchiveUtilityClient } from '@/components/converter/archive/ArchiveUtilityClient';

export const metadata = toolMetadata('create-zip');

export default function Page() {
  const tool = getToolBySlug('create-zip')!;
  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 py-10 sm:px-6">
      <ToolPageSeo slug="create-zip" />
      <ArchiveUtilityClient
        mode="create-zip"
        title="Create ZIP Archive"
        description="Bundle multiple files into a single DEFLATE-compressed ZIP archive locally in your browser with duplicate-name protection."
        limitsText="Limit: up to 50 files, 100 MiB combined input size."
      />
      <AdSlot placement="tool-after-converter" format="horizontal" tool={tool} />
      <WhyFileNimble mode="client" toolLabel="Create ZIP" />
      <RelatedTools tool={tool} />
    </div>
  );
}
