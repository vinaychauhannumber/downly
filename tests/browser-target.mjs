// Set PREVIEW_URL only in the test environment. Never commit a share link.
const link = process.env.PREVIEW_URL;
export const origin = link
  ? new URL(link).origin
  : process.env.TEST_ORIGIN || 'http://127.0.0.1:' + (process.env.PORT || 3000);
export const width = Number(process.env.TEST_WIDTH || 390);
export function device(size = width) {
  const mobile = size < 640;
  return {
    viewport: { width: size, height: 860 },
    isMobile: mobile,
    hasTouch: mobile,
  };
}
export async function session(browser, size = width) {
  const ctx = await browser.newContext(device(size));
  if (link) {
    const page = await ctx.newPage();
    try {
      await page.goto(link, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page
        .locator('main a[href="/merge-pdf"]')
        .first()
        .waitFor({ timeout: 30000 });
    } catch {
      throw Error('Preview access failed. Check the network and PREVIEW_URL.');
    } finally {
      await page.close();
    }
  }
  return ctx;
}
