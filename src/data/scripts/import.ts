import { findCharacter } from '../characters';
import { importedId } from './custom';

export const fileLimit = 256 * 1024;
export interface ScriptDraft {
  name: string;
  author: string;
  characterIds: string[];
}

// Read only public labels and identifiers. Never load external art, overrides or night orders.
export function importScript(text: string): ScriptDraft {
  if (text.length > fileLimit) throw Error('Choose a JSON file under 256 KB.');
  if (/^https?:/i.test(text.trim()))
    throw Error('Open the link, then copy the script JSON and paste it here.');
  let data: unknown;
  try {
    data = JSON.parse(text.trim().replace(/"\\_meta"/g, '"_meta"'));
  } catch {
    throw Error('Paste the complete script JSON, including the square brackets.');
  }
  if (!Array.isArray(data)) throw Error('Expected a list of character IDs in square brackets.');
  const draft: ScriptDraft = { name: '', author: '', characterIds: [] };
  const seen = new Set<string>();
  let meta = false;
  for (const [i, item] of data.entries()) {
    const entry: unknown = item;
    const obj = entry && typeof entry === 'object' && 'id' in entry ? entry : null;
    const raw = typeof entry === 'string' ? entry : obj?.id;
    if (obj && raw === '_meta') {
      if (meta) throw Error('Only one script can be imported at a time.');
      meta = true;
      for (const key of ['name', 'author'] as const) {
        const label = (obj as Record<string, unknown>)[key];
        if (label == null) continue;
        if (typeof label !== 'string') throw Error('The script ' + key + ' must be text.');
        draft[key] = label.trim();
      }
      continue;
    }
    const result = importedId.safeParse(raw);
    if (!result.success) throw Error('Check entry ' + (i + 1) + '. Each character needs an ID.');
    const simple = result.data.toLowerCase().replace(/[_-]/g, '');
    const id = findCharacter(simple)?.id ?? result.data;
    if (seen.has(id))
      throw Error((findCharacter(id)?.name ?? id) + ' appears twice. Include each character once.');
    seen.add(id);
    if (seen.size > 200) throw Error('Choose a script with 200 characters or fewer.');
    draft.characterIds.push(id);
  }
  if (!seen.size) throw Error('No characters found. Paste the whole script.');
  return draft;
}
