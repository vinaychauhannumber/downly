export const maxTransfer = 100 * 1024 * 1024;

export function localPeer() {
  return new RTCPeerConnection({ iceServers: [] });
}

// Restrict signaling to a single data channel and local host candidates.
function privateCandidate(line: string) {
  const parts = line.split(' ');
  const host = parts[4] || '';
  return parts[7] === 'host' && /^(?:[a-z0-9-]+\.local|(?:10\.\d+|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d+\.\d+|f[cd][a-f0-9]{2}:[a-f0-9:]+)$/i.test(host);
}

export function checkDescription(sdp: string) {
  const lines = sdp.split(/\r?\n/);
  const media = lines.filter(line => line.startsWith('m='));
  if (media.length !== 1 || !media[0].startsWith('m=application ') || !media[0].includes('webrtc-datachannel'))
    throw Error('Expected a data channel.');
  const candidates = lines.filter(line => line.startsWith('a=candidate:'));
  if (!candidates.length) throw Error('No local connection available. Use Chrome on the same Wi-Fi.');
  if (!candidates.every(privateCandidate)) throw Error('A private Wi-Fi connection is required.');
  return sdp;
}

export async function describePeer(pc: RTCPeerConnection) {
  await pc.setLocalDescription();
  if (pc.iceGatheringState !== 'complete') await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 3500);
    pc.onicegatheringstatechange = () => {
      if (pc.iceGatheringState === 'complete') { clearTimeout(timer); resolve(); }
    };
  });
  // Discard extraneous public and non-routable interfaces on dual-stack phones.
  const local = (pc.localDescription?.sdp || '').split(/\r?\n/)
    .filter(line => !line.startsWith('a=candidate:') || privateCandidate(line))
    .map(line => line.startsWith('c=IN ') ? 'c=IN IP4 0.0.0.0' : line);
  return checkDescription(local.join('\r\n'));
}

export async function signal(path: string, message: Record<string, string>) {
  const response = await fetch(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(message), signal: AbortSignal.timeout(70000),
  });
  if (!response.ok) throw Error(response.status === 404 ? 'Code expired or already used. Create a new code.' : 'Pairing service unavailable. Please try again.');
  return (await response.json()).sdp as string | undefined;
}
