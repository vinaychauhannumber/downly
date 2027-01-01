import { chromium } from 'playwright';
import { origin, device } from './browser-target.mjs';
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import ffmpeg from '@ffmpeg-installer/ffmpeg';

const browser = await chromium.launch({channel: 'chrome'});
try {
  for (const width of [1280,390]) {
    const page = await browser.newPage(device(width));
    const api = [];
    page.on('request', r => {
      if(new URL(r.url()).pathname.startsWith('/api/')) api.push(new URL(r.url()).pathname);
    });
    page.on('response', r => {
      if (new URL(r.url()).hostname.endsWith('wikimedia.org')) console.log(new URL(r.url()).hostname,r.status());
    });
    page.on('requestfailed', r=>console.log(new URL(r.url()).hostname,r.failure()?.errorText));
    await page.goto(origin,{waitUntil:'domcontentloaded'});
    const root = page.locator('#downloader');
    const field = root.getByPlaceholder('Paste video link');
    await field.fill('https://youtu.be/icitZubDmFI?si=discard');
    await root.getByRole('button',{name:'Continue',exact:true}).click();
    const error = root.getByRole('alert');
    const prepare = root.getByRole('button',{name:'Prepare download'});
    await prepare.or(error).waitFor();
    if(await error.count()) throw Error(await error.first().innerText());
    assert.match(await root.innerText(),/Arching Eruption/);
    await prepare.click();
    const save = root.getByRole('link',{name:'Save WebM'});
    await save.or(error).waitFor({timeout:190000});
    if(await error.count()) throw Error(await error.first().innerText());
    assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    const event=page.waitForEvent('download');
    await save.click();
    const path = await (await event).path();
    assert.equal(statSync(path).size,22595739);
    execFileSync(ffmpeg.path,['-v','error','-xerror','-threads','2','-i',path,'-map','0:v:0','-map','0:a:0','-f','null','-']);
    await field.fill('https://youtu.be/AbCdef12345');
    await save.waitFor({state:'hidden'});
    await root.getByRole('button',{name:'Continue',exact:true}).click();
    await error.waitFor();
    assert.match(await error.first().innerText(),/No matching public-domain/);
    assert.deepEqual(api,[]);
    console.log('PASS',width,'verified and decoded full WebM, no Downly API or pairing, missing source rejected');
    await page.close();
  }
}finally{await browser.close()}
