'use client';

import { useEffect, useRef, useState } from 'react';
import { Laptop, Download } from 'lucide-react';
import { checkDescription, describePeer, localPeer, maxTransfer, signal } from '@/lib/local-peer';

export function ComputerDownload({ url }: { url: string }) {
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [working, setWorking] = useState(false);
  const [file, setFile] = useState<{ href: string; name: string }>();
  const current = useRef<RTCPeerConnection | null>(null);
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.href); }, [file]);

  async function connect() {
    if (working) return;
    if (typeof RTCPeerConnection === 'undefined') return setMessage('Use a browser with WebRTC support.');
    const pc = localPeer();
    current.current = pc;
    setWorking(true);
    setMessage('Connecting to your computer…');
    let timer: ReturnType<typeof setTimeout>;
    const active = () => current.current === pc;
    const finish = (text: string) => {
      if (!active()) return;
      current.current = null;
      clearTimeout(timer);
      pc.close();
      setWorking(false);
      setCode('');
      setMessage(text);
    };
    stop.current = () => finish('Transfer cancelled.');
    const timeout = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => finish('Connection timed out. Check your Wi-Fi and create a new code.'), ms);
    };
    timeout(90000);
    pc.ondatachannel = ({ channel }) => {
      channel.binaryType = 'arraybuffer';
      const chunks: ArrayBuffer[] = [];
      let received = 0, size = 0, name = '';
      channel.onclose = () => finish('Connection closed. Create a new code.');
      channel.onopen = () => {
        timeout(240000);
        channel.send(url);
        setMessage('Approve this video in the companion window on your computer.');
      };
      channel.onmessage = ({ data }) => {
        if (!active()) return;
        timeout(90000);
        try {
          if (data instanceof ArrayBuffer) {
            received += data.byteLength;
            if (!size || !data.byteLength || received > size || data.byteLength > 16384) throw Error();
            chunks.push(data);
            setMessage('Receiving MP4 · ' + Math.floor(received * 100 / size) + '%');
            return;
          }
          if (typeof data !== 'string' || data.length > 4096) throw Error();
          const response = JSON.parse(data);
          if (typeof response.error === 'string') return finish(response.error);
          if (typeof response.stage === 'string') return setMessage(response.stage);
          if (!size && Number.isSafeInteger(response.size) && response.size >= 12 && response.size <= maxTransfer) {
            size = response.size;
            name = String(response.name).replace(/[^A-Za-z0-9 _.-]/g, '_').slice(0, 120).replace(/\.mp4$/i, '') + '.mp4';
            return;
          }
          if (!response.done || !size || received !== size ||
              new TextDecoder().decode(chunks[0].slice(4, 8)) !== 'ftyp') throw Error();
          setFile({ name, href: URL.createObjectURL(new Blob(chunks, { type: 'video/mp4' })) });
          finish('MP4 ready. Save it before closing this tab.');
        } catch { finish('Incomplete or invalid video transfer.'); }
      };
    };
    try {
      const sdp = await signal('/api/pair', { action: 'join', code });
      if (!active()) return;
      await pc.setRemoteDescription({ type: 'offer', sdp: checkDescription(sdp || '') });
      const answer = await describePeer(pc);
      if (active()) await signal('/api/pair', { action: 'answer', code, sdp: answer });
    } catch (error) {
      finish(error instanceof Error ? error.message : 'Could not pair. Create a new code.');
    }
  }

  return (
    <details className="mt-4 rounded-xl border border-white/10 bg-[#14191c] px-4 py-3 text-left text-sm text-neutral-300">
      <summary className="cursor-pointer font-medium text-emerald-300"><Laptop className="mr-2 inline size-4" />Use my computer</summary>
      <p className="mt-3">Save a permitted public YouTube video as MP4 using your computer and this browser on the same Wi-Fi. Up to 720p and 100 MB.</p>
      <ol className="my-3 list-decimal space-y-2 pl-5">
        <li>On your computer, <a href="/downly-companion.zip" download className="text-emerald-300 underline">download the companion</a> and unzip it. Install Node.js 22+, yt-dlp and FFmpeg as listed in README.txt.</li>
        <li>In that folder, run <code className="text-white">node downly.cjs</code>. Open the private link on your computer and keep it open.</li>
        <li>Enter the one-time code here. Approve only your own request on the computer.</li>
      </ol>
      {!file && <form className="flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); void connect(); }}>
        <input aria-label="Companion code" autoComplete="off" autoCapitalize="off" placeholder="One-time code" disabled={working}
          value={code} onChange={e => setCode(e.target.value.replace(/\s/g, '').toLowerCase().slice(0, 24))}
          className="min-w-0 flex-auto rounded-lg border border-white/20 bg-black/25 p-3 text-base text-white" />
        {working ? <button key="cancel" type="button" onClick={() => stop.current()}>Cancel</button> :
          <button key="pair" type="submit" disabled={!/^[a-f0-9]{24}$/.test(code)} className="rounded-lg bg-emerald-300 px-4 py-3 font-semibold text-neutral-950 disabled:opacity-50">Pair and request MP4</button>}
      </form>}
      <p role="status" className="mt-2 break-words">{message}</p>
      {file && <a download={file.name} href={file.href} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-emerald-300 px-4 py-3 font-semibold text-black"><Download size={16} />Save MP4</a>}
      <p className="mt-3 text-xs text-neutral-400">Downly holds connection details for up to 3 minutes. The video travels directly between devices. Only use trusted Wi-Fi.</p>
    </details>
  );
}
