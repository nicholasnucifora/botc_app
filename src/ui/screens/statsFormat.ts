export function percent(n: number, of: number): string {
  return of > 0 ? `${Math.round((n / of) * 100)}%` : '–';
}

export const hours = (ms: number | null) =>
  ms === null ? '–' : (ms / 3_600_000).toLocaleString(undefined, { maximumFractionDigits: 1 });
