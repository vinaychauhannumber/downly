import assert from 'node:assert/strict';
import test from 'node:test';
import { PairingRooms } from '../.test-build/pairing.js';
import { checkDescription, describePeer } from '../.test-build/local-peer.js';

const code = '0123456789abcdef01234567';
const owner = 'abcdef0123456789abcdef01';
const offer = { action:'offer', code, owner, sdp:'v=0 offer' };
test('rooms enforce single use, owner checks, expiry, size and capacity limits', () => {
  const rooms = new PairingRooms(1);
  const send = (obj, now=0) => rooms.exchange(obj,now);
  assert.equal(send({...offer,code:'test'}).status,400);
  assert.equal(send({...offer,sdp:'v=0'+'x'.repeat(13000)}).status,400);
  assert.equal(send(offer).status,200);
  assert.equal(send(offer).status,409);
  assert.equal(send({...offer,code:'a'.repeat(24)}).status,503);
  assert.equal(send({action:'join',code}).sdp,offer.sdp);
  const answer={action:'answer',code,sdp:'v=0 answer'};
  assert.equal(send(answer).status,200);
  assert.equal(send(answer).status,404);
  assert.equal(send({action:'poll',code}).status,404);
  assert.equal(send({action:'poll',code,owner}).sdp,answer.sdp);
  assert.equal(send({action:'poll',code,owner}).status,404);
  assert.equal(send(offer).status,200);
  assert.equal(send({action:'join',code},180000).status,404);
});
test('pairing exposes private data candidates only, including on dual-stack phones', async () => {
  const sdp='v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n';
  const candidate=host=>'a=candidate:1 1 udp 1 '+host+' 55555 typ host\r\n';
  assert.throws(()=>checkDescription(sdp+candidate('8.8.8.8')));
  assert.throws(()=>checkDescription(sdp+candidate('127.0.0.1')));
  assert.throws(()=>checkDescription(sdp+candidate('local.local')+'m=audio 1 RTP\r\n'));
  const allowed=sdp+candidate('10.0.2.15');
  const result=await describePeer({ setLocalDescription:async()=>{}, iceGatheringState:'complete',
    localDescription:{sdp:allowed+candidate('fec0::1')+candidate('8.8.8.8')} });
  assert.equal(result,allowed);
});
