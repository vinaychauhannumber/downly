import test from 'node:test';
import assert from 'node:assert/strict';
import { findPublicVideo, publicVideo, receiveVideo } from '../.test-build/public-video.js';

const id = 'AbCdef12345';
const credit = '<a href="https://www.youtube.com/watch?v=' + id + '">Source</a>';
const info = {
  url: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Video.webm?tracking=ignored',
  mime: 'video/webm', size: 3, width: 640, height: 480, sha1: 'a9993e364706816aba3e25717850c26c9cd0d89d',
};
const rights = { Credit:credit, Copyrighted:'False', License:'pd', LicenseShortName:'Public domain', AttributionRequired:'false', Restrictions:'' };
function fixture(overrides={}, changes={}) {
  const extmetadata = Object.fromEntries(Object.entries({...rights,...overrides}).map(([k,value])=>[k,{value}]));
  return { pageid: 15, title: 'File:Video.webm', ns: 6, imageinfo: [{ ...info, extmetadata, ...changes }] };
}

test('accepts an exact public-domain video source and removes tracking', () => {
  assert.equal(publicVideo(fixture(), id).url,info.url.split('?')[0]);
  assert.equal(publicVideo(fixture(), id.toLowerCase()), null);
  for (const value of [credit.replace('youtube.com','youtube.com.example.org'), credit+credit.replace(id,'ABCDEf12345'), 'https://youtu.be/'+id, ''])
    assert.equal(publicVideo(fixture({Credit:value}),id),null);
});
test('rejects ambiguous rights, audio, oversize, external and derivative files', () => {
  for(const patch of [{License:'cc-by'},{LicenseShortName:'CC BY'},{Copyrighted:'True'},{AttributionRequired:'true'},{Restrictions:'non-free'},{Restrictions:undefined}])
    assert.equal(publicVideo(fixture(patch),id),null);
  for(const patch of [{size:105000000},{sha1:''},{mime:'audio/ogg'},{url:info.url.replace('upload.', 'evil.')},{url:info.url.replace('commons/', 'commons/thumb/')}])
    assert.equal(publicVideo(fixture({},patch),id),null);
});
test('browser checks exact byte count and published file checksum before saving',async t=>{
  const copy=publicVideo(fixture(),id);
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original;});
  const get=async data=>{
    globalThis.fetch=async()=>new Response(data,{headers:{'content-type':copy.mime}});
    return receiveVideo(copy,new AbortController().signal,()=>{});
  };
  assert.equal(await (await get('abc')).text(),'abc');
  for(const data of ['','ab','abcd','xyz'])await assert.rejects(get(data));
});

test('finds alternate YouTube credits sequentially and stops on a provider limit',async t=>{
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original;});
  for(const prefix of ['youtu.be/', 'www.youtube.com/shorts/']){
    const requests=[];
    globalThis.fetch=async url=>{
      const query=url.searchParams.get('geuquery');
      requests.push(query);
      if(query!==prefix+id) return Response.json({batchcomplete:''});
      const page=fixture({Credit:credit.replace('www.youtube.com/watch?v=',prefix)});
      return Response.json({query:{pages:{15:page}}});
    };
    assert.equal((await findPublicVideo(id,new AbortController().signal)).checksum,info.sha1);
    assert.equal(requests[0],'www.youtube.com/watch?v='+id);
    assert.equal(requests.at(-1),prefix+id);
  }
  let calls=0;
  globalThis.fetch=async()=>{calls++;return new Response(null,{status:429});};
  await assert.rejects(findPublicVideo(id,new AbortController().signal));
  assert.equal(calls,1);
});
