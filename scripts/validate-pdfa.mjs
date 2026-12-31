// The unmodified validator and notices are copied alongside this worker at build time.
self.onmessage = async ({ data }) => {
  try {
    const { createValidator } = await import('/pdfjs/validation/dist/index.js');
    const wasm = await (
      await fetch('/pdfjs/validation/generated/verapdf.wasm')
    ).arrayBuffer();
    const validator = await createValidator({ wasm });
    const report = validator.validate(new Uint8Array(data), { flavour: '2b' });
    self.postMessage({
      compliant: report.compliant,
      count: report.totalAssertions,
      failed: report.failedRules.map((r) => r.clause).slice(0, 5),
    });
  } catch {
    self.postMessage({ error: true });
  }
};
