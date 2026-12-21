import { toolMetadata } from '@/lib/seo';
import { SheetConverter } from '@/components/converter/document/SheetConverter';
export const metadata = toolMetadata('csv-to-xlsx');
export default function Page() { return <SheetConverter mode="csv-to-xlsx" />; }
