import { ToPdfPage, toPdfMetadata } from '@/components/converter/pdf/ToPdfPage';

export const metadata = toPdfMetadata('markdown-to-pdf');

export default function Page() {
  return <ToPdfPage slug="markdown-to-pdf" />;
}
