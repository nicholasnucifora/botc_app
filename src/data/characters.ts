import metaJson from './official/meta.json';
import nightSheetJson from './official/nightsheet.json';
import rolesJson from './official/roles.json';
import type { CharacterDef, NightSheet, OfficialMeta } from './schema';

// These files are validated by scripts/sync-official-data.ts when downloaded, so they're
// trusted here rather than re-validated on every app start.

/** Every released character, from The Pandemonium Institute's roles.json. */
export const CHARACTERS: readonly CharacterDef[] = rolesJson as CharacterDef[];

/** The official master night order covering every released character. */
export const NIGHT_SHEET: NightSheet = nightSheetJson;

export const OFFICIAL_META: OfficialMeta = metaJson;

const BY_ID = new Map(CHARACTERS.map((c) => [c.id, c]));

export function findCharacter(id: string): CharacterDef | undefined {
  return BY_ID.get(id);
}

export function getCharacter(id: string): CharacterDef {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`Unknown character id "${id}"`);
  return def;
}

export const TRAVELLERS: readonly CharacterDef[] = CHARACTERS.filter((c) => c.team === 'traveller');
