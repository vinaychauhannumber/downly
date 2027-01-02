'use client';

import { useEffect, useRef, useState } from 'react';
import { Link as LinkIcon, Clipboard, X, ArrowRight, Loader2 } from 'lucide-react';
import { PublicVideoCard } from './PublicVideoCard';
import type { PublicVideo } from '@/lib/public-video';
import { ComputerDownload } from './ComputerDownload';
import { normalizeMediaUrl } from '@/lib/media-policy';
import { detectPlatform } from '@/lib/utils';
import { YouTubeIcon, InstagramIcon } from './icons';

interface UrlInputProps {
  url: string;
  setUrl: (url: string) => void;
  onAnalyze: (customUrl?: string, serverOnly?: boolean) => void;
  publicCopy: PublicVideo | null;
  checkCommons?: boolean;
  analyzing: boolean;
  waking: boolean;
  cancelAnalysis: () => void;
  error: string | null;
}

export function UrlInput({
  url,
  setUrl,
  onAnalyze,
  analyzing,
  waking,
  cancelAnalysis,
  error,
  publicCopy,
  checkCommons = true,
}: UrlInputProps) {
  const platform = detectPlatform(url);
  const source = normalizeMediaUrl(url);

  const input = useRef<HTMLInputElement>(null);
  const [hint, setHint] = useState('');
  const Icon = platform === 'youtube' ? YouTubeIcon : platform === 'instagram' ? InstagramIcon : LinkIcon;

  // A visitor can paste into the server-rendered field before React handles changes.
  useEffect(() => {
    const field = input.current;
    if (field && field.value !== field.defaultValue) setUrl(field.value);
  }, [setUrl]);

  async function paste() {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (text) setUrl(text);
      setHint(text ? '' : 'Copy a link first, then paste it here.');
    } catch {
      setHint('Use your keyboard or touch and hold the field to paste.');
    }
    input.current?.focus();
  }

  return (
    <div className="mx-auto w-full max-w-3xl scroll-mt-8 px-5" id="downloader">
      <form
        className="flex flex-col gap-3 sm:flex-row"
        onSubmit={event => {
          event.preventDefault();
          if (!analyzing && url.trim()) onAnalyze();
        }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-white/20 bg-[#1c1e20] px-4 focus-within:border-emerald-300">
          <Icon className="size-5 shrink-0 text-neutral-400" />
          <input
            ref={input}
            type="text"
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            aria-label="Video link"
            value={url}
            onChange={event => {
              setHint('');
              setUrl(event.target.value);
            }}
            placeholder="Paste video link"
            disabled={analyzing}
            className="h-14 min-w-0 flex-1 text-base text-white outline-none placeholder:text-neutral-400"
          />
          {url ? (
            <button
              type="button"
              aria-label="Clear link"
              className="p-2 text-neutral-400 hover:text-white"
              disabled={analyzing}
              onClick={() => {
                setUrl('');
                input.current?.focus();
              }}
            >
              <X className="size-5" />
            </button>
          ) : (
            <button type="button" onClick={paste} disabled={analyzing}
              className="flex items-center gap-1.5 py-3 text-sm font-medium text-neutral-300 hover:text-white">
              <Clipboard className="size-4" /> Paste
            </button>
          )}
        </div>
        <button type="submit" disabled={analyzing || !url.trim()}
          className="flex sm:w-44 min-h-13 items-center justify-center gap-2 rounded-xl bg-emerald-300 px-6 font-semibold text-[#10231d] enabled:hover:bg-emerald-200 disabled:cursor-not-allowed disabled:bg-[#90d8bd]">
          {analyzing ? <>Checking link <Loader2 className="size-4 animate-spin" /></> :
            <>Continue <ArrowRight className="size-5" /></>}
        </button>
      </form>
      {hint && <p role="status" className="mt-3 text-sm text-neutral-300">{hint}</p>}
      {waking && (
        <div className="mt-3 text-sm text-neutral-300">
          <span role="status">Waiting for the media server. We’ll retry your link once when it’s ready.</span>{' '}
          <button type="button" onClick={cancelAnalysis} className="text-emerald-300 underline">Cancel</button>
        </div>
      )}
      {error && <p role="alert" className="mt-3 break-words text-sm text-red-300">{error}</p>}
      {source?.platform === 'youtube' && checkCommons && (
        <p className="mt-3 text-sm text-neutral-300">
          Continue checks this video ID on Wikimedia Commons for a public-domain copy up to 100 MB. No installation needed.
          {' '}<button type="button" className="text-emerald-300 underline" disabled={analyzing}
            onClick={() => onAnalyze(undefined, true)}>Try server instead</button>
        </p>
      )}
      {publicCopy && <PublicVideoCard key={publicCopy.checksum} video={publicCopy} />}
      {source?.platform === 'youtube' && !publicCopy && <ComputerDownload key={source.id} url={source.url} />}
      {error && source?.platform === 'youtube' && (
        <p className="mt-2 text-sm text-neutral-300">
          Your own upload? Open{' '}
          <a className="text-emerald-300 underline" href="https://studio.youtube.com/"
            target="_blank" rel="noopener noreferrer">YouTube Studio</a>
          {' '}and choose Content → video menu → Download.
        </p>
      )}
      <p className="mt-4 text-center text-sm text-neutral-400">
        Only download content you own or have permission to use.
      </p>
      {analyzing && (
        <div role="status" className="mt-8 rounded-2xl border border-white/10 bg-[#191b1c] p-5 sm:p-7">
          <span className="sr-only">Checking available downloads…</span>
          <div aria-hidden className="flex flex-col gap-5 rounded-xl border border-white/10 p-4 sm:flex-row">
            <div className="skeleton aspect-video w-full sm:w-48" />
            <div className="flex-1 space-y-4">
              <div className="skeleton h-5 w-4/5" />
              <div className="skeleton h-4 w-1/2" />
              <div className="skeleton h-4 w-2/3" />
            </div>
          </div>
          <div aria-hidden className="skeleton mt-6 h-24" />
        </div>
      )}
    </div>
  );
}
