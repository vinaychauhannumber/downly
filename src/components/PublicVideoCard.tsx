'use client';
import { track } from '@/lib/analytics';

import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { receiveVideo, type PublicVideo } from '@/lib/public-video';

export function PublicVideoCard({ video }: { video: PublicVideo }) {
  const [progress, setProgress] = useState<number | null>(null);
  const [file, setFile] = useState('');
  const [error, setError] = useState('');
  const active = useRef<AbortController | null>(null);
  const format = video.format === 'webm' ? 'WebM' : video.format.toUpperCase();

  useEffect(
    () => () => {
      active.current?.abort();
      if (file) URL.revokeObjectURL(file);
    },
    [file],
  );

  async function prepare() {
    track('tool_usage', 'video');
    const controller = new AbortController();
    active.current = controller;
    setProgress(0);
    setError('');
    const timer = setTimeout(() => controller.abort('timeout'), 180000);
    try {
      const blob = await receiveVideo(video, controller.signal, setProgress);
      if (!controller.signal.aborted) {
        setFile(URL.createObjectURL(blob));
        track('download_received', 'commons');
      }
    } catch {
      if (
        !controller.signal.aborted ||
        controller.signal.reason === 'timeout'
      ) {
        track('download_failed', 'commons');
        setError(
          'Could not retrieve and verify the file. Recheck the link or try again later.',
        );
      }
    } finally {
      clearTimeout(timer);
      setProgress(null);
    }
  }

  const button =
    'inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-300 px-5 py-3 font-semibold text-neutral-950 hover:bg-emerald-200';
  return (
    <section
      aria-label="Public-domain video"
      className="mt-5 rounded-2xl border border-emerald-300/20 bg-[#14191c] p-5 text-left text-sm text-neutral-300"
    >
      <p className="text-emerald-300">Public domain · Wikimedia Commons</p>
      <h3 className="my-2 break-words text-base font-semibold text-white">
        {video.title}
      </h3>
      <p>
        {format} · {video.width} × {video.height} ·{' '}
        {(video.size / 1048576).toFixed(1)} MB
      </p>
      <p className="my-3">
        This copy credits the YouTube link you entered. Its format or length may
        differ.{' '}
        <a
          href={video.source}
          className="text-emerald-300 underline"
          target="_blank"
          rel="noreferrer"
        >
          Check source and license
        </a>
      </p>
      {file ? (
        <a
          onClick={() => track('save_click', 'commons')}
          href={file}
          className={button}
          download={
            'Downly-' +
            video.title.replace(/[^a-zA-Z0-9 _-]/g, '_').slice(0, 95) +
            '.' +
            video.format
          }
        >
          <Download size={18} />
          Save {format}
        </a>
      ) : progress === null ? (
        <button type="button" className={button} onClick={prepare}>
          Prepare download
        </button>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <span role="status">
            {progress === 100
              ? 'Checking file…'
              : 'Downloading · ' + progress + '%'}
          </span>
          <button
            type="button"
            onClick={() => active.current?.abort()}
            className="p-2 underline"
          >
            Cancel
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-red-300">
          {error}
        </p>
      )}
    </section>
  );
}
