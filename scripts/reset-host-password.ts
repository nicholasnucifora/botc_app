import { execFileSync } from 'node:child_process';
import { keyFor } from '../server/api';

/**
 * For when a host has forgotten their password and the reminder didn't help. Needs a login to
 * the Cloudflare account that owns the site. Every device will have to enter the new password.
 *
 *   npm run reset-host-password -- "Nick's house" "new password"
 *
 * Add --local to change the copy used in development, or --preview for the test site's.
 */
const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith('--'));
const [name, password] = args.filter((a) => !a.startsWith('--'));
if (!name || !password) {
  console.error('Usage: npm run reset-host-password -- "<host name>" "<new password>"');
  process.exit(1);
}

const where = flags.includes('--local') ? ['--local'] : ['--remote'];
const database = flags.includes('--preview')
  ? ['botc-storyteller-preview', '--env', 'preview']
  : ['botc-storyteller'];
const quoted = (value: string) => `'${value.replaceAll("'", "''")}'`;

function sql<T>(command: string): T[] {
  const output = execFileSync(
    process.execPath,
    [
      'node_modules/wrangler/bin/wrangler.js',
      'd1',
      'execute',
      ...database,
      ...where,
      '--json',
      '--command',
      command,
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
  );
  return (JSON.parse(output) as Array<{ results: T[] }>)[0]!.results;
}

const [host] = sql<{ id: string; name: string; salt: string }>(
  `SELECT id, name, salt FROM hosts WHERE name = ${quoted(name)} COLLATE NOCASE`,
);
if (!host) {
  console.error(`There's no host called ${name}.`);
  process.exit(1);
}
const key = await keyFor(password, host.salt);
sql(
  `UPDATE hosts SET key = ${quoted(key)}, open_key = NULL, hint = COALESCE(NULLIF(hint, ''), 'Ask the location owner') WHERE id = ${quoted(host.id)}`,
);
console.log(`Done: ${host.name} has a new password.`);
