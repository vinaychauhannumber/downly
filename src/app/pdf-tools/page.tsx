import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { StructuredData } from '@/components/StructuredData';
import { pageMeta } from '@/lib/site-config';
import Dashboard from '@/pdf/Dashboard';
const description =
  'Edit, convert, compress, organize and secure your PDFs with Downly.';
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
        <StructuredData
          application
          appName="Downly PDF Tools"
          appDescription={description}
          appUrl="/pdf-tools"
        />
        <div className="mx-auto max-w-6xl px-5 py-12 sm:py-16">
          <h1 className="text-center text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Every PDF tool you need,{' '}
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
