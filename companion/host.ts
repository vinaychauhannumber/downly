import { checkDescription, describePeer, localPeer } from '../src/lib/local-peer';
import { normalizeMediaUrl } from '../src/lib/media-policy';

const token = location.hash.slice(1);
history.replaceState(null, '', '/');
const el = (id: string) => document.getElementById(id)!;
const random = () => crypto.randomUUID().replaceAll('-', '').slice(0, 24);
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const status = (message: string) => { el('status').textContent = message; };
async function post(route: string, body: object) {
  const response = await fetch(route, {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(75000),
  });
  if (!response.ok) throw Error(route === '/pair' ? 'Pairing failed. Check the companion link or create a fresh code.' : await response.text());
  return response;
}
async function transfer(dc: RTCDataChannel, url: string) {
  const { id } = await (await post('/save', { url })).json();
  const deadline = Date.now() + 18 * 60000;
  while (dc.readyState === 'open' && Date.now() < deadline) {
    const job = await (await post('/status', { id })).json();
    if (job.status === 'failed') throw Error(job.error);
    if (job.status !== 'completed') {
      status(job.stage);
      dc.send(JSON.stringify({ stage: job.stage }));
      await delay(1000);
      continue;
    }
    const file = await post('/file', { id });
    const reader = file.body!.getReader();
    dc.send(JSON.stringify({ size: Number(file.headers.get('content-length')), name: job.fileName }));
    status('Transferring MP4 to the paired browser…');
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        for (let i = 0; i < value.length; i += 16384) {
          while (dc.bufferedAmount > 512 * 1024) {
            if (dc.readyState !== 'open' || Date.now() > deadline) throw Error('Transfer interrupted.');
            await delay(25);
          }
          dc.send(value.slice(i, i + 16384));
        }
      }
    } finally { await reader.cancel(); }
    dc.send(JSON.stringify({ done: true }));
    status('MP4 sent. Save the file on the paired device.');
    return;
  }
  throw Error('Transfer timed out.');
}
async function start() {
  el('begin').hidden = true;
  const lan = el('lan') as HTMLInputElement;
  lan.disabled = true;
  el('again').hidden = true;
  const pc = localPeer();
  const dc = pc.createDataChannel('downly');
  const code = random(), owner = random();
  let finished = false;
  const finish = (message?: string) => {
    if (finished) return;
    finished = true;
    clearTimeout(timeout);
    if (message) status(message);
    el('review').hidden = true;
    el('code').textContent = '';
    lan.disabled = false;
    el('again').hidden = false;
    pc.close();
  };
  const timeout = setTimeout(() => finish('Code expired.'), 240000);
  const fail = (e: unknown) => {
    if (finished) return;
    const error = e instanceof Error ? e.message : 'Download failed.';
    status(error);
    if (dc.readyState === 'open') dc.send(JSON.stringify({ error }));
    else finish(error);
  };
  dc.onclose = () => finish();
  dc.onopen = () => { status('Connected. Waiting for a video request…'); el('code').textContent = ''; };
  dc.onmessage = event => {
    dc.onmessage = null;
    const source = typeof event.data === 'string' && normalizeMediaUrl(event.data);
    if (!source || source.platform !== 'youtube') return finish('Invalid video request.');
    const link = el('source') as HTMLAnchorElement;
    link.href = link.textContent = source.url;
    status('Check the requested video before approving.');
    el('review').hidden = false;
    el('decline').onclick = () => { el('review').hidden = true; fail(Error('Request declined.')); };
    el('approve').onclick = () => {
      clearTimeout(timeout);
      el('review').hidden = true;
      status('Checking video…');
      dc.send(JSON.stringify({ stage: 'Checking video on your computer…' }));
      void transfer(dc, source.url).catch(fail);
    };
  };
  try {
    status('Creating a private connection…');
    let sdp = await describePeer(pc);
    if (lan.checked) {
      // Keep browser-provided mDNS candidates and add explicit LAN candidates
      // when the owner opts in on networks without multicast discovery.
      const addresses: string[] = await (await post('/lan', {})).json();
      sdp = sdp.split('\r\n').flatMap(line => {
        if (!line.startsWith('a=candidate:') || !line.includes('.local ')) return [line];
        return [line, ...addresses.map(ip => {
          const parts = line.split(' ');
          parts[4] = ip;
          return parts.join(' ');
        })];
      }).join('\r\n');
    }
    await post('/pair', { action: 'offer', code, owner, sdp: checkDescription(sdp) });
    el('code').textContent = code.match(/.{4}/g)!.join(' ');
    status('Keep this window open and share the code only with your own device.');
    while (!finished) {
      await delay(2500);
      if (finished) break;
      const { sdp } = await (await post('/pair', { action: 'poll', code, owner })).json();
      if (sdp) {
        await pc.setRemoteDescription({ type: 'answer', sdp: checkDescription(sdp) });
        return;
      }
    }
  } catch (e) { fail(e); }
}
el('again').onclick = () => void start();
el('begin').onclick = () => void start();
