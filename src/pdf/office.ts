import { openPDF, render, jpg } from './media';
import { ensure, type Input, type Output } from './options';
export async function convert({
  slug,
  files,
  progress,
  signal,
}: Input): Promise<Output> {
  ensure(
    crossOriginIsolated,
    'Open this page directly in a current desktop browser with cross-origin isolation.',
  );
  const file = files[0],
    ext = file.name.split('.').pop()!.toLowerCase();
  let data = new Uint8Array(await file.arrayBuffer());
  if (slug === 'pdf-to-pdfa') {
    // Flatten before archival export to avoid carrying unembedded source fonts.
    const { PDFDocument } = await import('pdf-lib');
    const src = await openPDF(file, signal),
      flat = await PDFDocument.create();
    try {
      for (let i = 0; i < src.numPages; i++) {
        signal.throwIfAborted();
        progress('Preparing archival image ' + (i + 1) + ' of ' + src.numPages);
        const { c, w, h } = await render(src, i, 3000, 2.5);
        const pic = await flat.embedJpg(
          await (await jpg(c, 0.96)).arrayBuffer(),
        );
        flat.addPage([w, h]).drawImage(pic, { width: w, height: h });
      }
      data = Uint8Array.from(await flat.save());
    } finally {
      await src.loadingTask.destroy();
    }
  }
  if (ext.endsWith('x')) {
    const { unzipSync } = await import('fflate');
    let count = 0,
      total = 0,
      found = false;
    const part = (
      {
        docx: 'word/document.xml',
        xlsx: 'xl/workbook.xml',
        pptx: 'ppt/presentation.xml',
      } as Record<string, string>
    )[ext];
    unzipSync(data, {
      filter: (entry) => {
        total += entry.originalSize;
        ensure(
          ++count < 3000 &&
            total < 80000000 &&
            !/vbaProject|embeddings\/.+|externalLinks\/.+|\.\./i.test(
              entry.name,
            ),
          'Unsupported Office archive, macros or attachments.',
        );
        if (entry.name === part) found = true;
        return false;
      },
    });
    ensure(found, 'The file contents do not match the selected Office format.');
  } else if (ext !== 'pdf')
    ensure(
      data.slice(0, 8).join() === '208,207,17,224,161,177,26,225',
      'Expected a legacy Office document.',
    );
  const { createWasmPaths } =
    await import('@matbee/libreoffice-converter/browser');
  const root = location.origin + '/pdfjs/office/';
  const urls: string[] = [];
  async function asset(name: string, type: string) {
    // Reuse the compressed runtime between Office tools. Never cache documents.
    const path = root + name + '.bin?v=2.7.2';
    let buf: ArrayBuffer;
    for (let attempt = 0; ; attempt++) {
      signal.throwIfAborted();
      progress(
        (attempt ? 'Retrying' : 'Loading') + ' local Office engine · ' + name,
      );
      try {
        const r = await fetch(path, {
          signal,
          cache: attempt ? 'reload' : 'force-cache',
        });
        ensure(r.ok && r.body, 'Office assets unavailable.');
        buf = await new Response(
          r.body.pipeThrough(new DecompressionStream('gzip')),
        ).arrayBuffer();
        break;
      } catch (error) {
        signal.throwIfAborted();
        if (!(error instanceof TypeError) || attempt > 0)
          throw Error(
            'Office download failed. Check your connection and retry.',
          );
      }
    }
    signal.throwIfAborted();
    const url = URL.createObjectURL(new Blob([buf], { type }));
    urls.push(url);
    return url;
  }
  let worker: Worker | undefined;
  const stop = () => {
    worker?.terminate();
  };
  try {
    const paths = createWasmPaths(root);
    const sofficeWasm = await asset('soffice.wasm', 'application/wasm');
    const sofficeData = await asset('soffice.data', 'application/octet-stream');
    // Own the worker lifetime so cancellation also stops a pending conversion.
    const archive = slug === 'pdf-to-pdfa';
    signal.throwIfAborted();
    const out = await new Promise<Blob>((resolve, reject) => {
      const engine = new Worker(root + 'worker.js');
      worker = engine;
      const fail = () =>
        reject(
          Error(
            'LibreOffice could not convert this document. Check the format and available memory.',
          ),
        );
      engine.onerror = fail;
      signal.addEventListener(
        'abort',
        () => {
          stop();
          fail();
        },
        { once: true },
      );
      engine.onmessage = ({ data: msg }) => {
        if (msg.type === 'loaded') {
          progress('Starting LibreOffice…');
          engine.postMessage({
            id: 1,
            type: 'init',
            ...paths,
            sofficeWasm,
            sofficeData,
          });
        } else if (msg.type === 'ready') {
          progress('Converting locally with LibreOffice…');
          const filterOptions = archive
            ? JSON.stringify({ SelectPdfVersion: { type: 'long', value: '2' } })
            : undefined;
          engine.postMessage(
            {
              id: 2,
              type: 'convert',
              inputData: data,
              inputExt: ext,
              outputFormat: 'pdf',
              filterOptions,
            },
            [data.buffer],
          );
        } else if (msg.type === 'result') {
          stop();
          resolve(
            new Blob([new Uint8Array(msg.data)], { type: 'application/pdf' }),
          );
        } else if (msg.type === 'error') fail();
      };
    });
    ensure(
      (await out.slice(0, 5).text()) === '%PDF-',
      'Conversion did not produce a PDF.',
    );
    if (archive) {
      progress('Checking PDF/A-2b conformance with veraPDF…');
      const validator = new Worker('/pdfjs/validation/validate.mjs', {
        type: 'module',
      });
      try {
        const buffer = await out.arrayBuffer();
        await new Promise<void>((resolve, reject) => {
          const fail = () =>
            reject(
              Error(
                'Could not run veraPDF in this browser. No archival file exported.',
              ),
            );
          signal.addEventListener('abort', fail, { once: true });
          validator.onerror = fail;
          validator.onmessage = ({ data }) => {
            if (data.error) fail();
            else if (!data.compliant || !data.count)
              reject(
                Error(
                  'PDF/A validation failed. Check rules ' +
                    data.failed.join(', ') +
                    '. No archival file exported.',
                ),
              );
            else resolve();
          };
          validator.postMessage(buffer, [buffer]);
        });
      } finally {
        validator.terminate();
      }
    }
    return {
      name: archive ? 'archive-2b.pdf' : 'converted.pdf',
      file: out,
      note: archive
        ? 'Passed veraPDF PDF/A-2b validation.'
        : 'Review fonts and page breaks.',
    };
  } finally {
    signal.removeEventListener('abort', stop);
    stop();
    urls.forEach((u) => URL.revokeObjectURL(u));
  }
}
