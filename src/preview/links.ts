// Keep every new design on the same cached /preview/ page, even when offline.
// Older links kept the settings in the query and the handoff number after #.
export function readPreviewLink({ search, hash }: Pick<URL, 'search' | 'hash'>) {
  const fragment = hash.slice(1);
  const initial = new URLSearchParams(fragment.includes('=') ? fragment : search);
  const value = initial.get('handoff') ?? fragment;
  return { initial, number: /^[012]$/.test(value) ? Number(value) : null };
}

export function previewLink(path: string, params: URLSearchParams, handoff: number | null) {
  const values = new URLSearchParams(params);
  if (handoff !== null) values.set('handoff', String(handoff));
  return path + '#' + values.toString();
}
