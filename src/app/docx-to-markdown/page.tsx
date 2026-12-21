import { toolMetadata } from '@/lib/seo';
import { WordConverter } from '@/components/converter/document/WordConverter';
export const metadata = toolMetadata('docx-to-markdown');
export default function Page() { return <WordConverter mode="docx-to-markdown" />; }
