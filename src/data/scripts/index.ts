import { findCharacter } from '../characters';
import { scriptFileSchema, scriptMetaSchema } from '../schema';
import badMoonRisingJson from './bad-moon-rising.json';
import sectsAndVioletsJson from './sects-and-violets.json';
import troubleBrewingJson from './trouble-brewing.json';

export interface Script {
  /** Original list before this game's Bootlegger additions. */
  base?: Script;
  id: string;
  name: string;
  author?: string | undefined;
  /** Characters on the script, in script order. Travellers are separate and always available. */
  characterIds: string[];
  /** Homebrew night orders from the script's `_meta`. Official characters use the master sheet. */
  firstNight?: string[];
  otherNight?: string[];
}

/** Parses a script in the official script-tool JSON format. */
export function parseScript(id: string, json: unknown): Script {
  const entries = scriptFileSchema.parse(json);
  let name: string | undefined;
  let author: string | undefined;
  let firstNight: string[] | undefined;
  let otherNight: string[] | undefined;
  const characterIds: string[] = [];

  for (const entry of entries) {
    if (typeof entry === 'string') {
      characterIds.push(entry);
    } else if (entry.id === '_meta') {
      ({ name, author, firstNight, otherNight } = scriptMetaSchema.parse(entry));
    } else {
      characterIds.push(entry.id);
    }
  }

  if (!name) throw new Error(`Script "${id}" has no _meta name`);
  const unknown = characterIds.filter((c) => !findCharacter(c));
  if (unknown.length > 0) {
    throw new Error(`Script "${id}" uses unknown characters: ${unknown.join(', ')}`);
  }

  return {
    id,
    name,
    characterIds,
    ...(author !== undefined && { author }),
    ...(firstNight !== undefined && { firstNight }),
    ...(otherNight !== undefined && { otherNight }),
  };
}

export const TROUBLE_BREWING = parseScript('trouble-brewing', troubleBrewingJson);
export const BAD_MOON_RISING = parseScript('bad-moon-rising', badMoonRisingJson);
export const SECTS_AND_VIOLETS = parseScript('sects-and-violets', sectsAndVioletsJson);

export type ScriptStatus = 'ready' | 'coming-later';

export interface ScriptListing {
  id: string;
  name: string;
  status: ScriptStatus;
  script?: Script;
}

/** A script the app can run. Throws for unknown or not-yet-supported scripts. */
export function getScript(id: string, snapshot?: Script): Script {
  if (snapshot && snapshot.id === id && id.startsWith('custom-')) return snapshot;
  const script = SCRIPT_LISTINGS.find((l) => l.id === id)?.script;
  if (!script) throw new Error(`Script "${id}" is not available`);
  return script;
}

/** The same script artwork in Home and Info, including custom sheets. */
export function scriptIcon(script: Script) {
  if (script.id === TROUBLE_BREWING.id) return 'imp';
  if (script.id === BAD_MOON_RISING.id) return 'zombuul';
  if (script.id === SECTS_AND_VIOLETS.id) return 'vortox';
  return script.characterIds[0] ?? 'imp';
}

/** A script's name, or its id if the app doesn't know it. */
export function scriptName(id: string, snapshot?: Script): string {
  if (snapshot && snapshot.id === id) return snapshot.name;
  return SCRIPT_LISTINGS.find((l) => l.id === id)?.name ?? id;
}

export const SCRIPT_LISTINGS: readonly ScriptListing[] = [
  { id: TROUBLE_BREWING.id, name: TROUBLE_BREWING.name, status: 'ready', script: TROUBLE_BREWING },
  { id: BAD_MOON_RISING.id, name: BAD_MOON_RISING.name, status: 'ready', script: BAD_MOON_RISING },
  {
    id: SECTS_AND_VIOLETS.id,
    name: SECTS_AND_VIOLETS.name,
    status: 'ready',
    script: SECTS_AND_VIOLETS,
  },
];
