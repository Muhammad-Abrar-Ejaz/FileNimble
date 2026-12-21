import { toolMetadata } from '@/lib/seo';
import { SheetConverter } from '@/components/converter/document/SheetConverter';
export const metadata = toolMetadata('json-to-xlsx');
export default function Page() { return <SheetConverter mode="json-to-xlsx" />; }
