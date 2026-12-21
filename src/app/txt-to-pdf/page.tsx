import { ToPdfPage, toPdfMetadata } from '@/components/converter/pdf/ToPdfPage';

export const metadata = toPdfMetadata('txt-to-pdf');

export default function Page() {
  return <ToPdfPage slug="txt-to-pdf" />;
}
