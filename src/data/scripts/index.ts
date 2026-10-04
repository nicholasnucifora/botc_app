import { findCharacter } from '../characters';
import { scriptFileSchema, scriptMetaSchema } from '../schema';
import troubleBrewingJson from './trouble-brewing.json';

export interface Script {
  id: string;
  name: string;
  author?: string;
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

export type ScriptStatus = 'ready' | 'coming-later';

export interface ScriptListing {
  id: string;
  name: string;
  status: ScriptStatus;
  script?: Script;
}

/** A script the app can run. Throws for unknown or not-yet-supported scripts. */
export function getScript(id: string): Script {
  const script = SCRIPT_LISTINGS.find((l) => l.id === id)?.script;
  if (!script) throw new Error(`Script "${id}" is not available`);
  return script;
}

export const SCRIPT_LISTINGS: readonly ScriptListing[] = [
  { id: TROUBLE_BREWING.id, name: TROUBLE_BREWING.name, status: 'ready', script: TROUBLE_BREWING },
  { id: 'bad-moon-rising', name: 'Bad Moon Rising', status: 'coming-later' },
  { id: 'sects-and-violets', name: 'Sects & Violets', status: 'coming-later' },
  { id: 'custom', name: 'Custom script', status: 'coming-later' },
];
