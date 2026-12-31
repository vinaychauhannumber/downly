import createModule from '@neslinesli93/qpdf-wasm';
console.log = console.error = console.warn = () => {};
self.onmessage = async ({ data: { input, action, password } }) => {
  try {
    const q = await createModule({
      locateFile: () => '/pdfjs/qpdf.wasm',
      noInitialRun: true,
      print: () => {},
      printErr: () => {},
    });
    q.FS.writeFile('/source.pdf', new Uint8Array(input));
    const args =
      action === 'protect-pdf'
        ? [
            '--encrypt',
            '--user-password=' + password,
            '--owner-password=' + crypto.randomUUID() + crypto.randomUUID(),
            '--bits=256',
            '--',
          ]
        : action === 'unlock-pdf'
          ? ['--password=' + password, '--decrypt']
          : action === 'compress-pdf'
            ? [
                '--object-streams=generate',
                '--recompress-flate',
                '--compression-level=9',
              ]
            : ['--object-streams=preserve'];
    const status = q.callMain(['/source.pdf', ...args, '/output.pdf']);
    if (status !== 0 && status !== 3) throw Error();
    const output = q.FS.readFile('/output.pdf');
    if (!output.length) throw Error();
    self.postMessage({ output, warnings: status === 3 }, [output.buffer]);
  } catch {
    self.postMessage({ error: true });
  }
};
