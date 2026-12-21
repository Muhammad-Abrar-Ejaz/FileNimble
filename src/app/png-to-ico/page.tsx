import { ImageUtilityPage, imageUtilityMetadata } from '@/components/converter/image/ImageUtilityPage';

export const metadata = imageUtilityMetadata('png-to-ico');

export default function Page() {
  return <ImageUtilityPage slug="png-to-ico" />;
}
