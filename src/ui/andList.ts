/** "14", "13 and 14", "12, 13 and 14". */
export function andList(items: ReadonlyArray<string | number>): string {
  return items.length <= 1
    ? String(items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
