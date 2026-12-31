import { ToolPage, toolMeta } from '@/pdf/ToolPage';
import { bySlug } from '@/pdf/catalog';
const tool = bySlug('pdf-editor')!;
export const metadata = toolMeta(tool);
export default function Page() {
  return <ToolPage tool={tool} />;
}
