'use client';

import { useState, useCallback, useSyncExternalStore, useMemo, useRef, useEffect } from 'react';
import {
  MediaMetadata,
  MediaFormatType,
  JobProgress,
  DownloadHistoryItem,
} from '@/lib/types';
import { normalizeMediaUrl } from '@/lib/media-policy';
import { findPublicVideo, type PublicVideo } from '@/lib/public-video';
import { track } from '@/lib/analytics';
import { ApiResponseError, apiErrorMessage, requestAnalysis, readApiResponse } from '@/lib/api-response';

const STORAGE_KEY = 'downly_download_history_v1';

function subscribeToHistory(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', callback);
  window.addEventListener('downly_history_updated', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('downly_history_updated', callback);
  };
}

function getHistorySnapshot(): string {
  if (typeof window === 'undefined') return '[]';
  try {
    return localStorage.getItem(STORAGE_KEY) || '[]';
  } catch {
    return '[]';
  }
}

function getHistoryServerSnapshot(): string {
  return '[]';
}

function notifyHistoryChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('downly_history_updated'));
  }
}

export function useDownload(preferredFormat: MediaFormatType = 'mp4', preferredQuality = '1080p') {
  const [url, setUrlValue] = useState('');
  const [waking, setWaking] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [publicCopy, setPublicCopy] = useState<PublicVideo | null>(null);
  const setUrl = useCallback((value: string) => {
    setPublicCopy(null);
    setUrlValue(value);
    setAnalyzeError(null);
  }, []);
  const [metadata, setMetadata] = useState<MediaMetadata | null>(null);

  const [selectedFormat, setSelectedFormatState] = useState<MediaFormatType>('mp4');
  const [selectedQuality, setSelectedQuality] = useState<string>('1080p');

  const [jobId, setJobId] = useState<string | null>(null);
  const [jobProgress, setJobProgress] = useState<JobProgress | null>(null);
  const [processing, setProcessing] = useState(false);
  const [processError, setProcessError] = useState<string | null>(null);
  const [downloadReady, setDownloadReady] = useState(false);
  const active = useRef<AbortController | null>(null);
  const stopActive = useCallback(() => {
    active.current?.abort();
    active.current = null;
  }, []);
  useEffect(() => stopActive, [stopActive]);

  const newOperation = useCallback(() => {
    stopActive();
    const controller = new AbortController();
    active.current = controller;
    return controller;
  }, [stopActive]);

  // useSyncExternalStore for hydration-safe external storage
  const historyRaw = useSyncExternalStore(
    subscribeToHistory,
    getHistorySnapshot,
    getHistoryServerSnapshot
  );

  const history: DownloadHistoryItem[] = useMemo(() => {
    try {
      const entries = JSON.parse(historyRaw);
      if (!Array.isArray(entries)) return [];
      return entries.filter(item => item && Number.isFinite(item.timestamp) &&
        ['id','url','title','format','quality'].every(key => typeof item[key] === 'string'));
    } catch {
      return [];
    }
  }, [historyRaw]);

  const setSelectedFormat = useCallback((format: MediaFormatType) => {
    const available = metadata?.formats.filter(f => f.type === format);
    if (!available?.length) return;
    track('format_selected', format);
    setSelectedFormatState(format);
    setSelectedQuality(available[0].quality);
  }, [metadata]);

  // Save history to localStorage
  const saveToHistory = useCallback((item: DownloadHistoryItem) => {
    try {
      const currentRaw = localStorage.getItem(STORAGE_KEY) || '[]';
      const prev: DownloadHistoryItem[] = JSON.parse(currentRaw);
      const filtered = prev.filter((h) => h.id !== item.id);
      const updated = [item, ...filtered].slice(0, 15);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      notifyHistoryChange();
    } catch {
      // Ignore
    }
  }, []);

  const clearHistory = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      notifyHistoryChange();
      return true;
    } catch {
      return false;
    }
  }, []);

  const removeHistoryItem = useCallback((id: string) => {
    try {
      const currentRaw = localStorage.getItem(STORAGE_KEY) || '[]';
      const prev: DownloadHistoryItem[] = JSON.parse(currentRaw);
      const updated = prev.filter((item) => item.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      notifyHistoryChange();
      return true;
    } catch {
      return false;
    }
  }, []);

  // Analyze URL Action
  const analyzeUrl = useCallback(
    async (inputUrl?: string, serverOnly = false) => {
      const targetUrl = (inputUrl || url).trim();
      if (!targetUrl) {
        setAnalyzeError('Please enter a valid video or reel URL');
        return;
      }

      const controller = newOperation();
      setProcessing(false);
      setWaking(false);
      setAnalyzing(true);
      setAnalyzeError(null);
      setPublicCopy(null);
      setMetadata(null);
      setJobId(null);
      setJobProgress(null);
      setDownloadReady(false);
      setProcessError(null);

      try {
        const source = normalizeMediaUrl(targetUrl);
        if (!source) throw new Error('Paste a link to a single YouTube video, Instagram Reel or video post.');
        if (!serverOnly && source.platform === 'youtube' && preferredFormat === 'mp4') {
          const timer = setTimeout(() => controller.abort('timeout'), 20000);
          try {
            const copy = await findPublicVideo(source.id, controller.signal);
            if (controller.signal.aborted) return;
            if (copy) setPublicCopy(copy);
            else setAnalyzeError('No matching public-domain video was found on Wikimedia Commons within the 100 MB limit.');
          } catch {
            if (!controller.signal.aborted || controller.signal.reason === 'timeout')
              setAnalyzeError('Wikimedia Commons is unavailable. Please try again later.');
          } finally {
            clearTimeout(timer);
            if (active.current === controller) setAnalyzing(false);
          }
          return;
        }
        const res = await requestAnalysis(source.url, controller.signal, () => setWaking(true));

        const data = await readApiResponse<{ data: MediaMetadata }>(res);

        if (!data.success) {
          throw new Error(data.message || data.error || 'Failed to analyze URL');
        }

        if (controller.signal.aborted) return;
        const meta: MediaMetadata = data.data;
        if (!meta || !Array.isArray(meta.formats)) {
          throw new ApiResponseError(res.status, 'The media server returned incomplete metadata. Please try again.');
        }
        const first = meta.formats.find(f => f.type === preferredFormat && f.quality === preferredQuality)
          ?? meta.formats.find(f => f.type === preferredFormat) ?? meta.formats[0];
        if (!first) throw new Error('No supported formats found.');
        track('platform_detected', meta.platform);
        setMetadata(meta);
        setSelectedFormatState(first.type);
        setSelectedQuality(first.quality);
      } catch (err: unknown) {
        const errorMsg = apiErrorMessage(err, 'Could not process this media URL.');
        if (!controller.signal.aborted) {
          track('analysis_failed', 'link');
          setAnalyzeError(errorMsg);
        }
      } finally {
        if (active.current === controller) {
          setWaking(false);
          setAnalyzing(false);
        }
      }
    },
    [url, newOperation, preferredFormat, preferredQuality]
  );

  // Sequential polling avoids overlapping requests and is aborted on reset/unmount.
  const pollJobStatus = useCallback(async (currentJobId: string, meta: MediaMetadata, controller: AbortController) => {
    const signal = controller.signal;
    const deadline = Date.now() + 20 * 60 * 1000;
    let failures = 0;
    while (!signal.aborted && Date.now() < deadline) {
      try {
        const remaining = Math.max(1, Math.min(15000, deadline - Date.now()));
        const res = await fetch(`/api/download/status/${currentJobId}`, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(remaining)]),
          cache: 'no-store',
          headers: { Accept: 'application/json' },
        });
        const data = await readApiResponse<{ job: JobProgress }>(res);
        if (signal.aborted) return;
        if (!data.success) {
          if (res.status >= 500) throw new ApiResponseError(res.status, data.message || 'Temporary server error. Please try again.');
          setProcessing(false);
          track('download_failed', selectedFormat);
          setProcessError(data.message || 'Error checking download status.');
          return;
        }
        failures = 0;
        const job: JobProgress = data.job;
        if (!job || typeof job.status !== 'string') {
          throw new ApiResponseError(res.status, 'The media server returned an incomplete job status.');
        }
        setJobProgress(job);
        if (job.status === 'completed') {
          setProcessing(false);
          setDownloadReady(true);
          track('download_ready', selectedFormat);
          if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) void import('canvas-confetti').then(({default: confetti}) => confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 }, colors: ['#06b6d4', '#6366f1', '#a855f7'] })).catch(() => {});
          saveToHistory({
            id: currentJobId, url: meta.url, title: meta.title, thumbnail: meta.thumbnail, platform: meta.platform,
            format: selectedFormat, quality: selectedQuality, timestamp: Date.now(), fileName: job.fileName || 'media_download', fileSize: job.fileSize,
          });
          return;
        }
        if (job.status === 'failed') {
          setProcessing(false);
          track('download_failed', selectedFormat);
          setProcessError(job.error || 'Media processing failed.');
          return;
        }
      } catch (err) {
        if (signal.aborted) return;
        const nonRetryable = err instanceof ApiResponseError && err.status >= 400 && err.status < 500;
        if (nonRetryable || ++failures >= 5) {
          setProcessing(false);
          track('download_failed', selectedFormat);
          setProcessError(apiErrorMessage(err, 'Unable to reach the download worker. Please try again.'));
          return;
        }
      }
      await new Promise<void>(resolve => {
        const done = () => { clearTimeout(timer); signal.removeEventListener('abort', done); resolve(); };
        const timer = setTimeout(done, failures ? 3000 : 1000);
        signal.addEventListener('abort', done, { once: true });
        if (signal.aborted) done();
      });
    }
    if (!signal.aborted) {
      setProcessing(false);
      track('download_failed', selectedFormat);
      setProcessError('Processing timed out. Please try again.');
    }
  }, [saveToHistory, selectedFormat, selectedQuality]);

  // Start Download Job
  const startDownload = useCallback(async () => {
    if (!metadata || processing || !metadata.formats.some(f => f.type === selectedFormat && f.quality === selectedQuality)) return;
    const controller = newOperation();
    track('download_click', selectedFormat);
    setProcessing(true);
    setProcessError(null);
    setDownloadReady(false);
    setJobProgress({
      jobId: 'init',
      status: 'queued',
      progress: 5,
      stage: 'Initializing download worker...',
      createdAt: Date.now(),
    });

    try {
      const res = await fetch('/api/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          url: metadata.url,
          format: selectedFormat,
          quality: selectedQuality,
        }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(70000)]),
      });

      const data = await readApiResponse<{ jobId: string }>(res);

      if (!data.success) {
        throw new Error(data.message || 'Failed to initialize processing job.');
      }

      if (controller.signal.aborted) return;
      if (typeof data.jobId !== 'string' || !data.jobId) {
        throw new ApiResponseError(res.status, 'The media server did not return a valid job ID.');
      }
      setJobId(data.jobId);
      await pollJobStatus(data.jobId, metadata, controller);
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      setProcessing(false);
      const msg = apiErrorMessage(err, 'Failed to start download.');
      track('download_failed', selectedFormat);
      setProcessError(msg);
    }
  }, [metadata, processing, selectedFormat, selectedQuality, pollJobStatus, newOperation]);

  const reset = useCallback(() => {
    stopActive();
    setAnalyzing(false);
    setWaking(false);
    setUrl('');
    setMetadata(null);
    setAnalyzeError(null);
    setJobId(null);
    setJobProgress(null);
    setProcessing(false);
    setDownloadReady(false);
    setProcessError(null);
  }, [stopActive, setUrl]);

  return {
    url,
    setUrl,
    analyzing,
    waking,
    cancelAnalysis: () => {
      stopActive();
      setWaking(false);
      setAnalyzing(false);
    },
    analyzeError,
    publicCopy,
    metadata,
    selectedFormat,
    setSelectedFormat,
    selectedQuality,
    setSelectedQuality: (quality: string) => {
      track('quality_selected', quality);
      setSelectedQuality(quality);
    },
    jobId,
    jobProgress,
    processing,
    processError,
    downloadReady,
    history,
    analyzeUrl,
    startDownload,
    reset,
    clearHistory,
    removeHistoryItem,
  };
}
