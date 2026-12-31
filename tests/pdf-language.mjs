import { origin, session } from './browser-target.mjs';
import 'regenerator-runtime/runtime.js';
import { chromium } from 'playwright';
import { PDFDocument } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const b = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
const failures = [];
try {
  const ctx = await session(b);
  for (const [target, expected] of [
    ['hindi-summary', /सोमवार|स्कूल|मंगलवार/],
    ['detailed', /AI summary · .+\[p\. 1\]/],
    ['summary', /school|snow|classes|Monday/i],
    ['hi', /[\u0900-\u097f]/],
    ['es', /escuela|colegio/i],
    ['fr', /école/i],
    ['en', /how are you/i],
  ]) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(target))
      continue;
    const p = await ctx.newPage();
    const external = new Map();
    p.on('request', (r) => {
      if (r.url().startsWith('https:') && !r.url().startsWith(origin + '/'))
        external.set(r, [r.method(), new URL(r.url()).hostname]);
    });
    p.on('requestfailed', (r) => {
      // Vercel injects feedback on previews. Only exclude its blocked script.
      if (
        r.url() === 'https://vercel.live/_next-live/feedback/feedback.js' &&
        r.failure()?.errorText === 'csp'
      )
        external.delete(r);
    });
    p.on('console', (m) => {
      if (m.type() === 'error' || m.text().includes('initialization failed'))
        console.log(m.text().slice(0, 170));
    });
    try {
      const ai = target.endsWith('summary') || target === 'detailed';
      const doc = await PDFDocument.create();
      const sheet = doc.addPage();
      if (target === 'en' || target === 'hindi-summary') {
        doc.registerFontkit(fontkit);
        const font = await doc.embedFont(
          await readFile('public/pdfjs/devanagari.ttf'),
          { subset: true },
        );
        sheet.drawText(
          ai ? 'सोमवार को स्कूल बंद है। मंगलवार को स्कूल खुलेगा। घर पर रहें।' : 'आप कैसे हैं',
          { x: 25, y: 740, size: 16, font },
        );
        if (!ai)
          sheet.drawText('?', {
            x: 25 + font.widthOfTextAtSize('आप कैसे हैं', 16),
            y: 740,
            size: 16,
          });
      } else {
        sheet.drawText(
          'The school is closed on Monday. Classes will resume on Tuesday.',
          { x: 25, y: 740, size: 12 },
        );
        if (ai)
          sheet.drawText(
            'Heavy snow has blocked the roads. Students should study at home.',
            { x: 25, y: 700, size: 12 },
          );
      }
      await p.goto(origin + (ai ? '/summarize-pdf' : '/translate-pdf'));
      const main = p.locator('main');
      await main
        .locator('input[type=file]')
        .first()
        .setInputFiles({
          name: 'school.pdf',
          mimeType: 'application/pdf',
          buffer: Buffer.from(await doc.save()),
        });
      if (ai) {
        await main.getByLabel('Method').selectOption('Browser AI');
        if (target === 'detailed')
          await main.getByLabel('Output').selectOption('Detailed summary');
        if (target === 'hindi-summary')
          await main.getByLabel('Document language').selectOption('hi');
      } else {
        if (target === 'en')
          await main
            .getByRole('combobox', { name: 'From', exact: true })
            .selectOption('hi');
        await main
          .getByRole('combobox', { name: 'To', exact: true })
          .selectOption(target);
      }
      await main
        .getByRole('button', {
          name: ai ? 'AI PDF Summarizer' : 'Translate PDF',
          exact: true,
        })
        .click();
      const alert = main.getByRole('alert');
      const link = main.locator('a[download]');
      await link.or(alert).first().waitFor({ timeout: 600000 });
      if (await alert.count()) throw Error(await alert.innerText());
      const text = await main.locator('pre').innerText();
      console.log(target, text.slice(0, 260));
      assert.match(text, expected);
      if (ai) assert.match(text, /\[p\. 1\]/);
      if (target === 'hi') assert.match(text, /मंगल/);
      const download = p.waitForEvent('download');
      await link.click();
      const bytes = await readFile(await (await download).path());
      if (ai) assert.equal(bytes.toString().trim(), text.trim());
      else assert.equal((await PDFDocument.load(bytes)).getPageCount(), 1);
      assert.ok(
        [...external.values()].every(
          ([method, host]) =>
            method === 'GET' && /(^|\.)(hf\.co|huggingface\.co)$/.test(host),
        ),
      );
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    } catch (e) {
      console.error(target, e.message.slice(0, 320));
      failures.push(target);
    } finally {
      await p.close();
    }
  }
} finally {
  await b.close();
}
assert.deepEqual(failures, []);
