import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, chmodSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { normalizeMediaUrl, isJobId, isValidQuality } from '../.test-build/media-policy.js';
import { describeMedia } from '../.test-build/media-info.js';
import { JobQueue } from '../.test-build/job-queue.js';
import { requestRateKey } from '../.test-build/security.js';
import { DownloadRequestSchema } from '../.test-build/validators.js';

const source = normalizeMediaUrl('https://youtu.be/AbCdef12345?si=tracking');
const fixture = {
  id: source.id, title: 'Authorized test clip', duration: 76, view_count: 19, channel: 'Test creator',
  availability: 'public', formats: [
    {format_id:'480', ext:'mp4', width:854,height:480,vcodec:'avc1',acodec:'none',filesize:1000000},
    {format_id:'360', ext:'mp4', width:640,height:360,vcodec:'avc1',acodec:'aac',filesize:800000},
    {format_id:'aud', ext:'m4a',vcodec:'none',acodec:'aac',abr:128,filesize:500000}
  ]
};

test('URL policy canonicalizes single video URLs and rejects non-video or deceptive hosts', () => {
  assert.equal(source.url, 'https://www.youtube.com/watch?v=AbCdef12345');
  assert.equal(normalizeMediaUrl('https://www.youtube.com/shorts/AbCdef12345').url, source.url);
  assert.equal(normalizeMediaUrl('https://instagram.com/reels/Example_1/?x=1').url, 'https://www.instagram.com/reel/Example_1/');
  for (const url of [
    'http://127.0.0.1/a', 'https://youtube.com.evil.test/watch?v=AbCdef12345',
    'https://user:pass@www.youtube.com/watch?v=AbCdef12345',
    'https://www.youtube.com:8443/watch?v=AbCdef12345', 'https://youtube.com/playlist?list=abc',
    'https://instagram.com/accounts/login/', 'https://youtu.be/invalid',
    'ftp://youtube.com/watch?v=AbCdef12345',
  ]) assert.equal(normalizeMediaUrl(url), null, url);
  assert.equal(isJobId('../cookies'), false);
  assert.equal(isValidQuality('mp3','1080p'), false);
  assert.equal(DownloadRequestSchema.safeParse({url:source.url,format:'mp4',quality:'320kbps'}).success,false);
});

test('forwarded IPs require an explicitly trusted proxy chain', () => {
  const headers = new Headers({'x-forwarded-for': '192.0.2.1, 198.51.100.5'});
  const prior = process.env.TRUST_PROXY_HOPS;
  try {
    delete process.env.TRUST_PROXY_HOPS;
    assert.equal(requestRateKey(headers), 'anonymous');
    process.env.TRUST_PROXY_HOPS = '1';
    assert.equal(requestRateKey(headers), '198.51.100.5');
    assert.equal(requestRateKey(new Headers({'x-forwarded-for':'not-an-ip'})), 'anonymous');
  } finally {
    if (prior === undefined) delete process.env.TRUST_PROXY_HOPS; else process.env.TRUST_PROXY_HOPS = prior;
  }
});

test('media choices are derived from actual source dimensions and audio availability', () => {
  const { metadata, choices } = describeMedia(fixture, source);
  assert.equal(metadata.durationFormatted,'1:16');
  assert.equal(metadata.viewCount,19);
  assert.deepEqual(metadata.formats.filter(x=>x.type==='mp4').map(x=>x.quality), ['480p','360p']);
  assert.equal(choices.find(x=>x.option.quality==='480p').selector,'480+aud');
  assert.equal(choices.find(x=>x.option.quality==='128kbps').selector,'aud');
  const unknown = describeMedia({...fixture,duration:undefined,view_count:undefined},source);
  assert.equal(unknown.metadata.durationFormatted,'Unknown');
  assert.equal(unknown.metadata.viewCount,undefined);
});

test('portrait formats use the short edge and restricted sources fail closed when marked', () => {
  const portrait = describeMedia({...fixture,formats:[{format_id:'p',ext:'mp4',width:1080,height:1920,vcodec:'avc1',acodec:'aac'}]},source);
  assert.equal(portrait.metadata.formats[0].quality,'1080p');
  for (const patch of [{availability:'private'},{availability:'unlisted'},{is_live:true},{has_drm:true},{age_limit:18},{entries:[]},{duration:3601}]) {
    assert.throws(()=>describeMedia({...fixture,...patch},source));
  }
});

test('FIFO queue enforces concurrency and capacity', async () => {
  const q = new JobQueue(1,1);
  const order=[];
  let release;
  assert.equal(q.add(async()=>{order.push(1);await new Promise(r=>release=r);}),true);
  assert.equal(q.add(async()=>{order.push(2);}),true);
  assert.equal(q.add(async()=>{order.push(3);}),false);
  await new Promise(r=>setImmediate(r));
  assert.equal(q.running,1);
  assert.deepEqual(order,[1]);
  release();
  await q.idle();
  assert.deepEqual(order,[1,2]);
  assert.equal(q.running,0);
});

test('worker processes a mocked, authorized media job and rejects unavailable quality', async t => {
  const temp = mkdtempSync(path.join(tmpdir(),'downly-test-'));
  t.after(()=>rmSync(temp,{recursive:true,force:true}));
  const executable=path.join(temp,'fake-yt-dlp');
  writeFileSync(executable, '#!/usr/bin/env node\nconst fs=require("node:fs"); const args=process.argv.slice(2); if(args.includes("--dump-single-json")) console.log('+JSON.stringify(JSON.stringify(fixture))+'); else { console.log("[download] 51.0%"); const out=args[args.indexOf("-o")+1].replace("%(ext)s",args.includes("-x")?"mp3":"mp4"); fs.copyFileSync(require("node:path").join(__dirname,"fixture.mp4"),out); }\n');
  chmodSync(executable,0o700);
  process.env.TEMP_DIR=path.join(temp,'jobs');
  process.env.YTDLP_PATH=executable;
  const { FFMPEG_BIN } = await import('../.test-build/media-engine.js');
  makeClip(FFMPEG_BIN, path.join(temp, 'fixture.mp4'), 'libx264');
  const {createJob,getJob}=await import('../.test-build/media-worker.js');
  const id=createJob(source.url,'mp4','480p','a'.repeat(64));
  const missing=createJob(source.url,'mp4','1080p','a'.repeat(64));
  assert.equal(isJobId(id),true);
  assert.equal(getJob('../fake-yt-dlp'),undefined);
  const deadline=Date.now()+5000;
  while(Date.now()<deadline && (!['completed','failed'].includes(getJob(id)?.status)|| !['completed','failed'].includes(getJob(missing)?.status))) await new Promise(r=>setTimeout(r,25));
  assert.equal(getJob(id).status,'completed');
  assert.equal(getJob(id).progress,100);
  assert.ok(getJob(id).expiresAt);
  assert.equal(getJob(missing).status,'failed');
});

function makeClip(bin, file, codec) {
  execFileSync(bin, ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=64x96:rate=10',
    '-f', 'lavfi', '-i', 'anullsrc', '-t', '0.5', '-c:v', codec, '-c:a', 'aac', file]);
}

test('selects AVC ahead of VP9 at the same resolution', () => {
  const avc = fixture.formats[1];
  const vp9 = { ...avc, format_id: 'vp9', vcodec: 'vp9', fps: 60 };
  const result = describeMedia({ ...fixture, formats: [vp9, avc] }, source);
  assert.equal(result.choices[0].selector, avc.format_id);
});

test('normalizes VP9 to AVC and rejects audio-only or corrupt MP4 files', async t => {
  const { FFMPEG_BIN, prepareMp4 } = await import('../.test-build/media-engine.js');
  const dir = mkdtempSync(path.join(tmpdir(), 'downly-playback-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'media.mp4');
  makeClip(FFMPEG_BIN, file, 'libvpx-vp9');
  await prepareMp4(file);
  const output = execFileSync(FFMPEG_BIN, ['-v', 'error', '-c:v', 'h264', '-i', file,
    '-map', '0:v:0', '-frames:v', '1', '-f', 'rawvideo', 'pipe:1']);
  assert.equal(output.length, 64 * 96 * 1.5);
  execFileSync(FFMPEG_BIN, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc', '-t', '0.5', '-c:a', 'aac', file]);
  await assert.rejects(prepareMp4(file), /playable MP4/);
  writeFileSync(file, 'broken');
  await assert.rejects(prepareMp4(file), /playable MP4/);
});

test('selection can survive a missing track without switching size or frame rate', () => {
  const [video, muxed, audio] = fixture.formats;
  const backup = { ...video, format_id: 'backup', acodec: 'aac' };
  const other = { ...backup, format_id: 'fast', fps: 60 };
  const result = describeMedia({ ...fixture, formats: [video, muxed, audio, backup, other].map(
    f => f === other ? { ...f, vcodec: 'vp9' } : f) }, source);
  assert.equal(result.choices[0].selector, '480+aud/backup');
});
