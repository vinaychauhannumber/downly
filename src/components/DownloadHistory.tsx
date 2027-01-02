'use client';

import { useState } from 'react';
import type { DownloadHistoryItem } from '@/lib/types';
import { timeAgo } from '@/lib/utils';
import { History, X, RotateCcw, ChevronDown, Film } from 'lucide-react';
import { useHydrated } from '@/pdf/useHydrated';

interface DownloadHistoryProps {
  history: DownloadHistoryItem[];
  onClear: () => boolean;
  onRemoveItem: (id: string) => boolean;
  onSelectUrl: (url: string) => void;
}

export function DownloadHistory({
  history,
  onClear,
  onRemoveItem,
  onSelectUrl,
}: DownloadHistoryProps) {
  const hydrated = useHydrated();
  const [expanded, expand] = useState(false);
  const [failed, setFailed] = useState(false);
  const more = history.length > 1;
  return (
    <section
      aria-label="Recent downloads"
      className="mx-auto mt-8 w-full max-w-3xl px-4"
    >
      <div className="rounded-2xl border border-white/10 bg-white/[.025] px-3 pb-2 sm:px-5">
        <div className="flex h-13 items-center justify-between gap-1 border-b border-white/10">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <History
              aria-hidden
              className="hidden min-[360px]:block size-4 text-emerald-300"
            />
            Recent downloads
          </h2>
          {more && (
            <button
              type="button"
              aria-label={expanded ? 'Show less' : 'Show all downloads'}
              aria-expanded={expanded}
              onClick={() => expand(!expanded)}
              className="mr-auto flex min-h-11 min-w-11 items-center justify-center text-xs text-emerald-300"
            >
              {history.length}
              <ChevronDown size={16} className={expanded ? 'rotate-180' : ''} />
            </button>
          )}
          {history.length > 0 && (
            <button
              type="button"
              className="min-h-11 text-xs text-neutral-300 hover:text-red-300"
              aria-label="Clear history"
              onClick={() => {
                const cleared = onClear();
                setFailed(!cleared);
                if (cleared) expand(false);
              }}
            >
              Clear all
            </button>
          )}
        </div>
        {!hydrated ? (
          <div className="flex h-18 items-center gap-3" aria-hidden>
            <div className="skeleton h-10 w-16" />
            <div className="skeleton h-4 w-1/2" />
          </div>
        ) : !history.length ? (
          <p className="flex min-h-18 flex-col justify-center text-xs text-neutral-400">
            <strong className="text-sm font-medium text-neutral-200">
              No recent downloads
            </strong>
            Completed server downloads appear here on this device.
          </p>
        ) : (
          <ul className="divide-y divide-white/10">
            {(expanded ? history : history.slice(0, 1)).map((item) => (
              <li key={item.id} className="flex h-18 items-center">
                <div className="relative mr-3 hidden h-10 w-16 shrink-0 overflow-hidden rounded-lg bg-neutral-800 min-[370px]:block">
                  <Film
                    aria-hidden
                    className="absolute inset-0 m-auto size-4 text-neutral-400"
                  />
                  {item.thumbnail && (
                    <img
                      src={item.thumbnail}
                      alt=""
                      width={64}
                      height={40}
                      loading="lazy"
                      className="relative size-full object-cover"
                      onError={(e) => {
                        e.currentTarget.hidden = true;
                      }}
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-sm font-medium"
                    title={item.title}
                  >
                    {item.title}
                  </p>
                  <p className="truncate text-xs text-neutral-400">
                    <span className="uppercase">
                      {item.format} · {item.quality}
                    </span>{' '}
                    · {timeAgo(item.timestamp)}
                  </p>
                </div>
                <button
                  type="button"
                  title="Process link again"
                  aria-label={'Process again — ' + item.title}
                  onClick={() => onSelectUrl(item.url)}
                  className="grid size-11 place-items-center text-neutral-300 hover:text-emerald-300"
                >
                  <RotateCcw size={16} />
                </button>
                <button
                  type="button"
                  title="Remove from history"
                  aria-label={'Remove from history — ' + item.title}
                  onClick={() => setFailed(!onRemoveItem(item.id))}
                  className="grid size-11 place-items-center text-neutral-400 hover:text-red-300"
                >
                  <X size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {failed && (
          <p role="alert" className="pb-2 text-sm text-red-300">
            Couldn’t update history. Check your browser’s storage settings.
          </p>
        )}
      </div>
    </section>
  );
}
