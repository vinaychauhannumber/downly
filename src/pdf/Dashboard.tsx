'use client';
import { track } from '@/lib/analytics';
import { useRef, useState } from 'react';
import { Search, SearchX } from 'lucide-react';
import { categories, tools } from './catalog';
import { Cards } from './Cards';
export default function Dashboard() {
  const input = useRef<HTMLInputElement>(null);
  const [text, search] = useState(''),
    [group, filter] = useState(-1);
  const results = tools.filter(
    (t) =>
      (group === -1 || group === t.group) &&
      text
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((w) =>
          (t.name + ' ' + t.description + ' ' + t.slug)
            .toLowerCase()
            .includes(w),
        ),
  );
  return (
    <>
      <label className="mx-auto my-7 flex max-w-xl items-center gap-3 rounded-xl border border-white/15 bg-[#16191c] px-4 py-3 focus-within:border-emerald-300">
        <Search size={19} className="text-emerald-300" />
        <input
          type="search" ref={input}
          aria-label="Search PDF tools"
          className="min-w-0 w-full outline-none"
          placeholder="Search PDF tools..."
          value={text}
          onBlur={()=>{if(text.trim()) track('tool_search',results.length?'results':'empty')}}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <div className="mb-8 flex flex-wrap justify-center gap-2">
        {['All Tools', ...categories].map((c, i) => (
          <button
            key={c}
            onClick={() => filter(i - 1)}
            aria-pressed={i - 1 === group}
            className="cursor-pointer rounded-full border border-white/10 px-3 py-2 text-sm text-neutral-300 transition hover:border-emerald-300 aria-pressed:border-emerald-300 aria-pressed:bg-emerald-300/10 aria-pressed:text-emerald-300"
          >
            {c}
          </button>
        ))}
      </div>
      <h2 className="mb-4 text-sm text-neutral-400" aria-live="polite">
        {results.length} {results.length === 1 ? 'tool' : 'tools'}
      </h2>
      {results.length ? <Cards items={results} /> : (
        <div className="rounded-2xl border border-white/10 bg-white/[.025] px-4 py-10 text-center">
          <SearchX className="mx-auto mb-3 text-emerald-300" aria-hidden />
          <p className="font-semibold">No matching PDF tools</p>
          <p className="mt-1 text-sm text-neutral-400">Try a different search or category.</p>
          <button className="mt-4 min-h-11 rounded-xl bg-emerald-300 px-5 font-semibold text-neutral-950 hover:bg-emerald-200"
            onClick={() => { search(''); filter(-1); input.current?.focus(); }}>
            Show all tools
          </button>
        </div>
      )}
    </>
  );
}
