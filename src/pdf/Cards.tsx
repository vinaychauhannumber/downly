import Link from 'next/link';
import {
  Combine,
  Scissors,
  PanelsTopLeft,
  RotateCw,
  Crop,
  Minimize2,
  Wrench,
  ScanText,
  FileText,
  Presentation,
  Table2,
  Images,
  Archive,
  FileCode2,
  FileInput,
  GalleryHorizontalEnd,
  Sheet,
  ImagePlus,
  Globe,
  ScanLine,
  FilePenLine,
  Stamp,
  ListOrdered,
  ListChecks,
  Signature,
  LockOpen,
  LockKeyhole,
  Blinds,
  Columns2,
  Sparkles,
  Languages,
  Workflow,
  ArrowUpRight,
} from 'lucide-react';
import { type Tool, colors, bySlug, popular } from './catalog';
const icons = [
  Combine,
  Scissors,
  PanelsTopLeft,
  RotateCw,
  Crop,
  Minimize2,
  Wrench,
  ScanText,
  FileText,
  Presentation,
  Table2,
  Images,
  Archive,
  FileCode2,
  FileInput,
  GalleryHorizontalEnd,
  Sheet,
  ImagePlus,
  Globe,
  ScanLine,
  FilePenLine,
  Stamp,
  ListOrdered,
  ListChecks,
  Signature,
  LockOpen,
  LockKeyhole,
  Blinds,
  Columns2,
  Sparkles,
  Languages,
  Workflow,
];
export function Badge({ tool }: { tool: Tool }) {
  const Icon = icons[tool.index];
  const color = colors[tool.group];
  return (
    <span
      className="inline-flex rounded-xl p-3"
      style={{ color, backgroundColor: color + '13' }}
    >
      <Icon size={24} strokeWidth={1.75} aria-hidden />
    </span>
  );
}
export function Cards({ items }: { items: Tool[] }) {
  return (
    <div className="grid gap-3 min-[450px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
      {items.map((t) => (
        <a
          key={t.slug}
          href={'/' + t.slug}
          className="group relative rounded-2xl border border-[#2a2d31] bg-[#16191c] p-5 shadow-sm transition duration-200 hover:border-emerald-300/70 hover:bg-[#1c2024] motion-safe:hover:-translate-y-0.5 focus-visible:outline-emerald-300"
        >
          <ArrowUpRight
            size={17}
            className="absolute right-5 top-5 text-zinc-500 group-hover:text-emerald-300"
          />
          <Badge tool={t} />
          <h3 className="mb-1.5 mt-4 font-semibold text-white group-hover:text-emerald-300">
            {t.name}
          </h3>
          <p className="text-sm leading-relaxed text-zinc-400">
            {t.description}
          </p>
        </a>
      ))}
    </div>
  );
}
export function Popular() {
  return (
    <section className="mx-auto max-w-5xl px-5 pb-12 sm:px-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Popular PDF Tools</h2>
        <Link
          prefetch={false}
          href="/pdf-tools"
          className="text-sm text-emerald-300"
        >
          View All PDF Tools →
        </Link>
      </div>
      <Cards items={popular.map((s) => bySlug(s)!)} />
    </section>
  );
}
