import { toolMetadata } from '@/lib/seo';
import { WordConverter } from '@/components/converter/document/WordConverter';
export const metadata = toolMetadata('markdown-to-docx');
export default function Page() { return <WordConverter mode="markdown-to-docx" />; }
