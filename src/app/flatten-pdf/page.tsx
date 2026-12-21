import { toolMetadata } from '@/lib/seo';
import { ToolPageSeo } from '@/components/seo/PageSeo';
import { WhyFileNimble } from '@/components/seo/WhyFileNimble';
import { getToolBySlug } from '@/lib/registry';
import { RelatedTools } from '@/components/tools/RelatedTools';
import { AdSlot } from '@/components/ads';
import { PdfUtilityClient } from '@/components/converter/pdf/PdfUtilityClient';

export const metadata = toolMetadata('flatten-pdf');

export default function Page() {
  const tool = getToolBySlug('flatten-pdf')!;
  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 py-10 sm:px-6">
      <ToolPageSeo slug="flatten-pdf" />
      <PdfUtilityClient
        mode="flatten-pdf"
        title="Flatten PDF Forms"
        description="Turn editable PDF AcroForm fields into static page content so values cannot be accidentally changed after sharing."
        limitsText="Limit: 1 unencrypted PDF, up to 25 MiB and 200 pages. Encrypted, signed, or scripted PDFs are rejected."
      />
      <AdSlot placement="tool-after-converter" format="horizontal" tool={tool} />
      <WhyFileNimble mode="client" toolLabel="Flatten PDF" />
      <RelatedTools tool={tool} />
    </div>
  );
}
