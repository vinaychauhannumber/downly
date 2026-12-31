import { origin, session } from './browser-target.mjs';
import { chromium } from 'playwright';
import { PDFDocument, degrees } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL,
  headless: true,
});
const uploads = [];
const errors = [];
browser.on('disconnected', () => {});
const contexts = new Map();
async function open(doc, width, route = 'pdf-editor') {
  if (!contexts.has(width)) contexts.set(width, await session(browser, width));
  const p = await contexts.get(width).newPage();
  p.setDefaultTimeout(45000);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 140));
  });
  p.on('request', (r) => {
    if (r.method() !== 'GET' || r.url().includes('/api/pdf'))
      uploads.push(r.url().slice(0, 100));
  });
  await p.goto(origin + '/' + route);
  if (route !== 'pdf-editor') {
    await p
      .locator('main input[type=file]')
      .first()
      .setInputFiles({
        name: 'invoice.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from(await doc.save()),
      });
  } else {
    await p.locator('.pdf-editor button.primary:enabled').first().waitFor();
    const wait = p.waitForEvent('filechooser');
    await p.getByText('Upload PDF File').click();
    await (
      await wait
    ).setFiles({
      name: 'invoice.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from(await doc.save()),
    });
  }
  await p
    .getByRole('button', { name: 'Apply Changes' })
    .or(p.locator('.pdf-editor [role=alert]'))
    .first()
    .waitFor();
  if (await p.locator('.pdf-editor [role=alert]').count())
    throw Error(
      await p.locator('.pdf-editor [role=alert]').first().innerText(),
    );
  return p;
}
async function download(p) {
  await p.getByText('Apply Changes').click();
  await p
    .getByText('Download PDF')
    .or(p.locator('.pdf-editor [role=alert]'))
    .first()
    .waitFor({ timeout: 60000 });
  if (await p.locator('.pdf-editor [role=alert]').count())
    throw Error(
      await p.locator('.pdf-editor [role=alert]').first().innerText(),
    );
  const wait = p.waitForEvent('download');
  await p.getByText('Download PDF').click();
  const d = await wait;
  assert.equal(d.suggestedFilename(), 'invoice-downly.pdf');
  return readFile(await d.path());
}
async function extract(bytes) {
  const task = getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: true,
  });
  const pdf = await task.promise,
    lines = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const content = await page.getTextContent();
    lines.push(
      content.items
        .filter((a) => a.str)
        .map((a) => a.str)
        .join(' '),
    );
  }
  await task.destroy();
  return lines;
}
try {
  for (const width of process.env.TEST_WIDTH
    ? [Number(process.env.TEST_WIDTH)]
    : [1280, 390]) {
    const doc = await PDFDocument.create(),
      page = doc.addPage([595, 842]);
    page.drawRectangle({
      x: 10,
      y: 690,
      width: 300,
      height: 120,
      color: { type: 'RGB', red: 0.8, green: 0.92, blue: 1 },
    });
    page.drawText('Invoice 123', { x: 45, y: 782, size: 14 });
    page.drawText('Total 456', { x: 45, y: 752, size: 14 });
    const p = await open(doc, width);
    await p.getByLabel('Zoom in', { exact: true }).click();
    await p.locator('.pages .object').first().click();
    const text = p.locator('.pages textarea').first();
    assert.equal(await text.inputValue(), 'Invoice 123');
    await text.fill('Invoice 987');
    await p.getByLabel('Undo', { exact: true }).click();
    await p.getByLabel('Redo', { exact: true }).click();
    assert.equal(await text.inputValue(), 'Invoice 987');
    const editedText = await extract(await download(p));
    assert.match(editedText[0], /Invoice 987/);
    assert.doesNotMatch(editedText[0], /Invoice 123/);
    await p.close();
    const formPage = await open(doc, width, 'pdf-forms');
    await formPage
      .locator('.pages .sheet')
      .first()
      .click({ position: { x: 84, y: 205 } });
    await formPage.getByLabel('Field name').fill('Customer');
    await formPage.getByLabel('Value', { exact: true }).fill('Taylor');
    await formPage.getByLabel('Character limit').fill('20');
    await formPage.getByLabel('Required').check();
    const out = await download(formPage),
      [result] = await extract(out);
    assert.match(result, /Invoice 123/);

    assert.match(result, /Total 456/);
    const field = (await PDFDocument.load(out))
      .getForm()
      .getTextField('Customer');
    assert.equal(field.getText(), 'Taylor');
    assert.equal(field.getMaxLength(), 20);
    assert(field.isRequired());
    await formPage.close();
    console.log('Text and forms passed at', width);
  }
  const rotated = await PDFDocument.create(),
    rp = rotated.addPage([595, 842]);
  rp.setRotation(degrees(90));
  rp.setCropBox(10, 15, 560, 810);
  rp.drawText('Old entry', { x: 55, y: 720, size: 15 });
  const rot = await open(rotated, Number(process.env.TEST_WIDTH || 1000));
  await rot.locator('.pages .object').first().click();
  await rot.locator('.pages textarea').first().fill('New entry');
  const edited = await download(rot);
  assert.match((await extract(edited))[0], /New entry/);
  assert.equal(
    (await PDFDocument.load(edited)).getPage(0).getRotation().angle,
    90,
  );
  await rot.close();
  const redaction = await open(
    rotated,
    Number(process.env.TEST_WIDTH || 1000),
    'redact-pdf',
  );
  await redaction
    .locator('.pages .sheet')
    .first()
    .click({ position: { x: 250, y: 120 } });
  redaction.once('dialog', (dialog) => dialog.accept());
  const safe = await download(redaction);
  assert.equal((await extract(safe))[0], '');
  console.log('Rotated crop and image-only redaction passed');
  await redaction.close();
  for (const [language, sample, pattern] of [
    ['eng', 'Invoice 123', /Invoice/],
    ['hin', 'भारत एक देश है', /भारत/],
    ['spa', 'Factura de venta', /Factura/i],
  ]) {
    const scan = await PDFDocument.create();
    const generator = await browser.newPage();
    const url = await generator.evaluate((sample) => {
      const c = document.createElement('canvas');
      c.width = 1200;
      c.height = 700;
      const ctx = c.getContext('2d');
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, 1200, 700);
      ctx.fillStyle = 'black';
      ctx.font = '56px Arial';
      ctx.fillText(sample, 100, 160);
      return c.toDataURL();
    }, sample);
    await generator.close();
    const img = await scan.embedPng(url);
    for (let i = 0; i < 2; i++)
      scan
        .addPage([600, 350])
        .drawImage(img, { x: 0, y: 0, width: 600, height: 350 });
    const p = await open(
      scan,
      Number(process.env.TEST_WIDTH || 1100),
      'ocr-pdf',
    );
    await p.getByLabel('OCR language').selectOption(language);
    await p.getByText('OCR scans (2)').click();
    await p
      .locator('.pages .object[title="Text"]')
      .first()
      .or(p.locator('.pdf-editor [role=alert]'))
      .first()
      .waitFor({ timeout: 60000 });
    if (await p.locator('.pdf-editor [role=alert]').count())
      throw Error(
        await p.locator('.pdf-editor [role=alert]').first().innerText(),
      );
    const lines = await extract(await download(p));
    assert.equal(lines.length, 2);
    for (const line of lines) assert.match(line, pattern);
    console.log('OCR text export passed', language);
    if (language !== 'eng') {
      await p.close();
      continue;
    }
    await p.locator('.pages .object[title="Text"]').first().click();
    await p.locator('.pages textarea').first().fill('Receipt');
    const changed = await extract(await download(p));
    assert.match(changed[0], /Receipt/);
    assert.doesNotMatch(changed[0], /Invoice/);
    assert.match(changed[1], /Invoice/);
    console.log('Two-page OCR and recognized text edit passed');
    await p.close();
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(uploads, []);
  console.log('No document uploads observed');
} finally {
  await browser.close();
}
