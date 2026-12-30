// Keep design choices in the fragment so all combinations work offline.
// Older links kept the settings in the query and the handoff number after #.
export function readPreviewLink({ search, hash }: Pick<URL, 'search' | 'hash'>) {
  const fragment = hash.slice(1);
  const initial = new URLSearchParams(fragment.includes('=') ? fragment : search);
  const value = initial.get('handoff') ?? fragment;
  return { initial, number: /^[012]$/.test(value) ? Number(value) : null };
}

export function previewLink(
  path: string,
  params: URLSearchParams,
  handoff: number | null,
  release?: string | null,
) {
  const values = new URLSearchParams(params);
  if (handoff !== null) values.set('handoff', String(handoff));
  // An older worker may control this tab until an open game ends. Without
  // the release query, even a simple reload would restore the stale page.
  const search = release ? '?release=' + encodeURIComponent(release) : '';
  return path + search + '#' + values.toString();
}
