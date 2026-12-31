import type { Page, Item } from './model';

// Keep only changed operations for an explicitly requested same-tab checkpoint.
// Reopening the same source file supplies pages, unedited runs and credentials.
export function saveDraft(key: string, pages: Page[]) {
  const reduced = pages.map((page) => ({
    ...page,
    items: page.items.filter((a) => a.edited || !/^\d+$/.test(a.id)),
  }));
  sessionStorage.setItem('downly.pdf.' + key, JSON.stringify(reduced));
}
export function restoreDraft(key: string, source: Page[]) {
  const raw = sessionStorage.getItem('downly.pdf.' + key);
  if (!raw || !confirm('Restore the saved edits for this PDF?')) return;
  return (JSON.parse(raw) as Page[]).map((page) => {
    const edits = new Map(page.items.map((a: Item) => [a.id, a]));
    const unchanged =
      page.src < 0 ? [] : source[page.n].items.filter((a) => !edits.has(a.id));
    return { ...page, items: [...unchanged, ...page.items] };
  });
}
