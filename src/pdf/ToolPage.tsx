import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { StructuredData } from '@/components/StructuredData';
import { pageMeta } from '@/lib/site-config';
import { Badge, Cards } from './Cards';
import { tools, editorModes, type Tool } from './catalog';
import { answers } from './answers';
import Workspace from './Workspace';
import Editor from '@/app/pdf-editor/editor';

export const toolMeta = (t: Tool) =>
  pageMeta(
    '/' + t.slug,
    t.slug === 'pdf-editor'
      ? 'Free PDF Editor – Edit PDF Text Online'
      : ((
          {
            'page-numbers': 'Add Page Numbers to PDF Online',
            'pdf-forms': 'PDF Form Filler and Form Creator',
            'jpg-to-pdf': 'JPG, PNG and WebP to PDF Converter',
            'merge-pdf': 'Merge PDF Files Online',
            'organize-pdf': 'Organize, Reorder and Delete PDF Pages',
            'split-pdf': 'Split PDF and Extract Pages Online',
          } as Record<string, string>
        )[t.slug] ?? t.name + ' Online'),
    t.description + ' ' + t.hint,
  );
export function ToolPage({ tool: t }: { tool: Tool }) {
  const mode = editorModes[t.slug],
    related = tools
      .filter((x) => x.slug !== t.slug)
      .sort((a, b) => Number(b.group === t.group) - Number(a.group === t.group))
      .slice(0, 4);
  const [question, answer] = answers[t.slug];
  const steps = [
    t.slug === 'html-to-pdf'
      ? 'Select HTML or paste the markup.'
      : 'Choose the source file on your device.',
    t.hint,
    'Review the result and download your copy.',
  ];
  const faq = [
    { question, answer },
    {
      question: 'Where is my file processed?',
      answer:
        'This tool runs in your browser. Download your result before closing this tab. Save a backup before changing signed documents.',
    },
  ];
  return (
    <>
      <Header />
      <StructuredData
        application
        productivity
        appName={t.name}
        appDescription={t.description}
        appUrl={'/' + t.slug}
        breadcrumbs={[
          { name: 'PDF Tools', url: '/pdf-tools' },
          { name: t.name, url: '/' + t.slug },
        ]}
        steps={steps.map((text, i) => ({
          name: ['Choose input', t.name, 'Review output'][i],
          text,
        }))}
        faqItems={faq.slice(0, 1)}
      />
      <nav
        aria-label="Breadcrumb"
        className="mx-auto w-full max-w-5xl px-5 pt-5 text-sm text-zinc-400"
      >
        {/* Full navigations leave the isolated tool policy. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="hover:text-white">
          Home
        </a>{' '}
        {'/ '}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="text-emerald-300" href="/pdf-tools">
          PDF Tools
        </a>{' '}
        / {t.name}
      </nav>
      {mode ? (
        <Editor mode={mode} title={t.name} description={t.description} />
      ) : (
        <main className="mx-auto w-full max-w-5xl px-5 pb-8 pt-9">
          <div className="mb-7 text-center">
            <Badge tool={t} />
            <h1 className="my-3 text-4xl font-bold tracking-tight text-white">
              {t.name}
            </h1>
            <p className="text-zinc-400">{t.description}</p>
          </div>
          <Workspace tool={t} />
        </main>
      )}
      <div className="mx-auto w-full max-w-5xl px-5 py-9 text-zinc-300">
        {t.slug === 'sign-pdf' && (
          <div className="mb-6 rounded-xl bg-white/5 p-4">
            <a
              className="text-emerald-300"
              href="mailto:?subject=Signature%20request&body=Please%20sign%20the%20attached%20document%20using%20https%3A%2F%2Fdownly.co.uk%2Fsign-pdf%20and%20return%20the%20signed%20copy."
            >
              Request a signature by email ↗
            </a>
            <p>
              Attach the PDF yourself before sending. No tracking or certificate
              is included.
            </p>
          </div>
        )}
        <h2 className="mb-4 text-xl font-semibold text-white">
          How to use {t.name}
        </h2>
        <ol className="list-inside list-decimal space-y-2">
          {steps.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ol>
        <h2 id="faq" className="mb-3 mt-9 text-xl font-semibold text-white">
          Frequently asked questions
        </h2>
        {faq.map((f) => (
          <details key={f.question} className="border-t border-white/10 py-4">
            <summary className="cursor-pointer">{f.question}</summary>
            <p className="mt-3 text-zinc-400">{f.answer}</p>
          </details>
        ))}
        <h2 className="mb-4 mt-9 text-xl font-semibold text-white">
          Related PDF tools
        </h2>
        <Cards items={related} />
      </div>
      <Footer />
    </>
  );
}
