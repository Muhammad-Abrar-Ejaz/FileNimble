import { toolMetadata } from '@/lib/seo';
import { SheetConverter } from '@/components/converter/document/SheetConverter';
export const metadata = toolMetadata('xlsx-to-json');
export default function Page() { return <SheetConverter mode="xlsx-to-json" />; }
