import { toolMetadata } from '@/lib/seo';
import { PdfTextConverter } from '@/components/converter/pdf/PdfTextConverter';
export const metadata = toolMetadata('pdf-to-html');
export default function Page() { return <PdfTextConverter format="html" />; }
