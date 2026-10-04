/**
 * Random ids for games and players. Uses getRandomValues rather than randomUUID because
 * randomUUID only exists on HTTPS, and the app is also opened over plain http on the local
 * network during development.
 */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
