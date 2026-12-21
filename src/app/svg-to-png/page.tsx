import { ImageUtilityPage, imageUtilityMetadata } from '@/components/converter/image/ImageUtilityPage';

export const metadata = imageUtilityMetadata('svg-to-png');

export default function Page() {
  return <ImageUtilityPage slug="svg-to-png" />;
}
