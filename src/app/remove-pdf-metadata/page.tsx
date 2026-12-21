import { toolMetadata } from '@/lib/seo';
import { ToolPageSeo } from '@/components/seo/PageSeo';
import { WhyFileNimble } from '@/components/seo/WhyFileNimble';
import { getToolBySlug } from '@/lib/registry';
import { RelatedTools } from '@/components/tools/RelatedTools';
import { AdSlot } from '@/components/ads';
import { PdfUtilityClient } from '@/components/converter/pdf/PdfUtilityClient';

export const metadata = toolMetadata('remove-pdf-metadata');

export default function Page() {
  const tool = getToolBySlug('remove-pdf-metadata')!;
  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 py-10 sm:px-6">
      <ToolPageSeo slug="remove-pdf-metadata" />
      <PdfUtilityClient
        mode="remove-pdf-metadata"
        title="Remove PDF Metadata"
        description="Strip document Title, Author, Subject, Keywords, Creator, Producer, timestamps, and XMP metadata streams locally in your browser."
        limitsText="Limit: 1 unencrypted PDF, up to 25 MiB and 200 pages. No scripts, signatures, or interactive forms."
      />
      <AdSlot placement="tool-after-converter" format="horizontal" tool={tool} />
      <WhyFileNimble mode="client" toolLabel="Remove PDF Metadata" />
      <RelatedTools tool={tool} />
    </div>
  );
}
