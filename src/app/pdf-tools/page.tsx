import { Breadcrumbs } from '@/components/Breadcrumbs';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { StructuredData } from '@/components/StructuredData';
import { pageMeta } from '@/lib/site-config';
import { tools } from '@/pdf/catalog';
import Dashboard from '@/pdf/Dashboard';
const description =
  `Use ${tools.length} free PDF tools in your browser. Edit text, merge files, compress PDFs, convert documents and recognize text in scans without uploading your files.`;
export const metadata = pageMeta(
  '/pdf-tools',
  'PDF Tools – Edit, convert and organize documents',
  description,
);
export default function Page() {
  return (
    <>
      <Header />
      <main className="bg-[#0e1011]">
        <Breadcrumbs items={[{name:'PDF Tools',url:'/pdf-tools'}]} />
        <StructuredData
          items={tools.map(t => ({ name: t.name, url: '/' + t.slug }))}
          breadcrumbs={[{ name: 'PDF Tools', url: '/pdf-tools' }]}
          appName="Downly PDF Tools"
          appDescription={description}
          appUrl="/pdf-tools"
        />
        <div className="mx-auto max-w-6xl px-5 py-12 sm:py-16">
          <h1 className="text-center text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Free PDF tools,{' '}
            <span className="text-emerald-300">in one place.</span>
          </h1>
          <p className="mt-4 text-center text-lg text-zinc-400">
            {description}
          </p>
          <Dashboard />
        </div>
      </main>
      <Footer />
    </>
  );
}
