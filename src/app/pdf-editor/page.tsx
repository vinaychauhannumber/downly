import { Header } from '@/components/Header';
import { StructuredData } from '@/components/StructuredData';
import { pageMeta } from '@/lib/site-config';
import Editor from './editor';
const description =
  'Edit PDF text, fill forms, sign documents and recognize scanned text locally in your browser with Downly.';
export const metadata = pageMeta('/pdf-editor', 'Edit PDF Online', description);
export default function Page() {
  return (
    <>
      <Header />
      <StructuredData
        appName="Downly PDF Editor"
        appUrl="/pdf-editor"
        appDescription={description}
        application
      />
      <Editor />
    </>
  );
}
