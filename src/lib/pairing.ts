// Only short-lived, single-use WebRTC signaling. No file relay or media URLs.
type Room = { expires: number; owner: string; offer: string; answer?: string };
export class PairingRooms {
  private rooms = new Map<string, Room>();
  constructor(private capacity = 100) {}
  exchange(body: Record<string, unknown>, now = Date.now()) {
    for (const [key, room] of this.rooms) if (room.expires <= now) this.rooms.delete(key);
    const { code, action, owner, sdp } = body;
    const valid = (s: unknown): s is string => typeof s === 'string' && /^[a-f0-9]{24}$/.test(s);
    if (!valid(code)) return { status: 400 };
    const room = this.rooms.get(code);
    if (action === 'offer' || action === 'answer') {
      if (typeof sdp !== 'string' || !sdp.startsWith('v=0') || sdp.length > 12000) return { status: 400 };
      if (action === 'offer') {
        if (!valid(owner) || owner === code) return { status: 400 };
        if (room) return { status: 409 };
        if (this.rooms.size >= this.capacity) return { status: 503 };
        const expires = now + 180000;
        this.rooms.set(code, { offer: sdp, owner, expires });
        setTimeout(() => {
          if (this.rooms.get(code)?.expires === expires) this.rooms.delete(code);
        }, 180000).unref();
        return { status: 200 };
      }
      if (!room || room.answer) return { status: 404 };
      room.answer = sdp;
      return { status: 200 };
    }
    if (!room) return { status: 404 };
    if (action === 'join' && !room.answer) return { status: 200, sdp: room.offer };
    if (action === 'poll' && room.owner === owner) {
      if (room.answer) this.rooms.delete(code);
      return { status: 200, sdp: room.answer };
    }
    return { status: 404 };
  }
}
