import { toolMetadata } from '@/lib/seo';
import { PdfTextConverter } from '@/components/converter/pdf/PdfTextConverter';
export const metadata = toolMetadata('pdf-to-markdown');
export default function Page() { return <PdfTextConverter format="markdown" />; }
