/**
 * Downloads the character data, night order, jinxes and character icons that
 * The Pandemonium Institute publishes for toolmakers, validates them, and writes them into the
 * repo. The output is committed: the app never fetches it at runtime.
 *
 *   npm run sync-data
 *   npm run sync-data -- --missing-icons   (keep the bundled rules and existing icons)
 *
 * Source: https://github.com/ThePandemoniumInstitute/botc-release/tree/main/resources
 * Use is subject to the Community Created Content Policy:
 * https://bloodontheclocktower.com/pages/community-created-content-policy
 */
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  jinxesFileSchema,
  KNOWN_CHARACTER_KEYS,
  nightSheetSchema,
  rolesFileSchema,
  SPECIAL_NIGHT_STEPS,
  type CharacterDef,
  type OfficialMeta,
} from '../src/data/schema';

const REPO = 'ThePandemoniumInstitute/botc-release';
const RAW = `https://raw.githubusercontent.com/${REPO}/main/resources`;
const API = `https://api.github.com/repos/${REPO}`;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'src/data/official');
const ICON_DIR = path.join(ROOT, 'public/characters');
const CCC_LOGO = path.join(ROOT, 'public/ccc-logo.png');

const warnings: string[] = [];

async function fetchOk(url: string): Promise<Response> {
  const res = await fetch(url, { headers: { 'User-Agent': 'botc-storyteller-sync' } });
  if (!res.ok) throw new Error(`GET ${url} failed: ${res.status} ${res.statusText}`);
  return res;
}

async function fetchJson(url: string): Promise<unknown> {
  return (await fetchOk(url)).json();
}

async function writeJson(file: string, data: unknown): Promise<void> {
  await writeFile(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function checkUnknownKeys(raw: unknown): void {
  if (!Array.isArray(raw)) return;
  const unknown = new Set<string>();
  for (const entry of raw) {
    for (const key of Object.keys(entry as object)) {
      if (!KNOWN_CHARACTER_KEYS.has(key)) unknown.add(key);
    }
  }
  if (unknown.size > 0) {
    warnings.push(
      `roles.json has fields the app doesn't model yet (dropped): ${[...unknown].join(', ')}`,
    );
  }
}

function checkConsistency(roles: CharacterDef[], nightIds: string[], jinxIds: string[]): void {
  const ids = new Set<string>();
  for (const role of roles) {
    if (ids.has(role.id)) throw new Error(`Duplicate character id in roles.json: ${role.id}`);
    ids.add(role.id);
  }
  const special = new Set<string>(SPECIAL_NIGHT_STEPS);
  for (const id of nightIds) {
    if (!special.has(id) && !ids.has(id)) {
      warnings.push(`nightsheet.json mentions unknown character "${id}"`);
    }
  }
  for (const id of jinxIds) {
    if (!ids.has(id)) warnings.push(`jinxes.json mentions unknown character "${id}"`);
  }
}

async function latestDataCommit(): Promise<string | null> {
  try {
    const commits = (await fetchJson(`${API}/commits?path=resources/data&per_page=1`)) as Array<{
      sha: string;
    }>;
    return commits[0]?.sha ?? null;
  } catch (err) {
    warnings.push(`Couldn't read the source commit (${(err as Error).message}); continuing.`);
    return null;
  }
}

/** The offline guide shows every character, including those outside the playable scripts. */
async function syncIcons(roles: CharacterDef[], missingOnly = false): Promise<number> {
  const byEdition = Map.groupBy(roles, (r) => r.edition);

  if (!missingOnly) await rm(ICON_DIR, { recursive: true, force: true });
  await mkdir(ICON_DIR, { recursive: true });
  const existing = new Set(await readdir(ICON_DIR));

  let count = 0;
  for (const [edition, editionRoles] of byEdition) {
    const listing = (await fetchJson(`${API}/contents/resources/characters/${edition}`)) as Array<{
      name: string;
    }>;
    const available = new Set(listing.map((f) => f.name));
    for (const role of editionRoles) {
      const files = [`${role.id}.webp`, `${role.id}_g.webp`, `${role.id}_e.webp`].filter((f) =>
        available.has(f),
      );
      if (files.length === 0) warnings.push(`No icon found for ${role.id} (${edition})`);
      for (const file of files) {
        if (existing.has(file)) continue;
        const res = await fetchOk(`${RAW}/characters/${edition}/${file}`);
        await writeFile(path.join(ICON_DIR, file), Buffer.from(await res.arrayBuffer()));
        count++;
      }
    }
  }
  return count;
}

async function main(): Promise<void> {
  if (process.argv.includes('--missing-icons')) {
    const data = await readFile(path.join(DATA_DIR, 'roles.json'), 'utf8');
    const count = await syncIcons(rolesFileSchema.parse(JSON.parse(data)), true);
    console.log(`Added ${count} missing icons.`);
    for (const warning of warnings) console.warn(warning);
    return;
  }
  console.log('Fetching official data…');
  const [rawRoles, rawNight, rawJinxes] = await Promise.all([
    fetchJson(`${RAW}/data/roles.json`),
    fetchJson(`${RAW}/data/nightsheet.json`),
    fetchJson(`${RAW}/data/jinxes.json`),
  ]);

  checkUnknownKeys(rawRoles);
  const roles = rolesFileSchema.parse(rawRoles);
  const nightSheet = nightSheetSchema.parse(rawNight);
  const jinxes = jinxesFileSchema.parse(rawJinxes);
  checkConsistency(
    roles,
    [...nightSheet.firstNight, ...nightSheet.otherNight],
    jinxes.flatMap((j) => [j.id, ...j.jinx.map((x) => x.id)]),
  );

  const meta: OfficialMeta = {
    source: `https://github.com/${REPO}/tree/main/resources`,
    commit: await latestDataCommit(),
    fetchedAt: new Date().toISOString(),
  };

  await mkdir(DATA_DIR, { recursive: true });
  await writeJson(path.join(DATA_DIR, 'roles.json'), roles);
  await writeJson(path.join(DATA_DIR, 'nightsheet.json'), nightSheet);
  await writeJson(path.join(DATA_DIR, 'jinxes.json'), jinxes);
  await writeJson(path.join(DATA_DIR, 'meta.json'), meta);

  console.log('Fetching character icons…');
  const iconCount = await syncIcons(roles);

  const logo = await fetchOk(`${RAW}/community/ccc-sleeve.png`);
  await writeFile(CCC_LOGO, Buffer.from(await logo.arrayBuffer()));

  console.log(
    `Done: ${roles.length} characters, ${nightSheet.firstNight.length}/${nightSheet.otherNight.length} first/other night entries, ${jinxes.length} jinx groups, ${iconCount} icons.`,
  );
  if (warnings.length > 0) {
    console.warn(`\n${warnings.length} warning(s):`);
    for (const w of warnings) console.warn(`  - ${w}`);
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exitCode = 1;
});
