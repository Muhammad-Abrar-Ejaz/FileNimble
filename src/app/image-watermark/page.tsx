import { ImageUtilityPage, imageUtilityMetadata } from '@/components/converter/image/ImageUtilityPage';

export const metadata = imageUtilityMetadata('image-watermark');

export default function Page() {
  return <ImageUtilityPage slug="image-watermark" />;
}
