import { ToPdfPage, toPdfMetadata } from '@/components/converter/pdf/ToPdfPage';

export const metadata = toPdfMetadata('svg-to-pdf');

export default function Page() {
  return <ToPdfPage slug="svg-to-pdf" />;
}
