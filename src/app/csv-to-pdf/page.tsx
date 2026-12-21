import { ToPdfPage, toPdfMetadata } from '@/components/converter/pdf/ToPdfPage';

export const metadata = toPdfMetadata('csv-to-pdf');

export default function Page() {
  return <ToPdfPage slug="csv-to-pdf" />;
}
