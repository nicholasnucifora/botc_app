import { z } from 'zod';
import { getCharacter } from '../characters';
import { SCRIPT_LISTINGS, type Script } from './index';

export const editions = SCRIPT_LISTINGS.flatMap((s) => (s.script ? [s.script] : []));
export const playableIds = [...new Set(editions.flatMap((s) => s.characterIds))];
const available = new Set(playableIds);
const title = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .refine((name) =>
    Array.from(name).every((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) !== 127),
  );
export const sheetAuthor = title;
export const sheetName = title.refine(
  (name) => !editions.some((s) => s.name.toLowerCase() === name.toLowerCase()),
);

// A saved sheet carries no author-supplied abilities, images, orders or markup.
export const customScriptSchema = z.object({
  id: z.string().regex(/^custom-[a-f0-9]{32}$/),
  name: sheetName,
  author: sheetAuthor.optional(),
  characterIds: z
    .array(z.string().refine((id) => available.has(id)))
    .min(5)
    .max(available.size)
    .refine(
      (ids) =>
        new Set(ids).size === ids.length &&
        ['townsfolk', 'minion', 'demon'].every((team) =>
          ids.some((id) => available.has(id) && getCharacter(id).team === team),
        ),
    ),
});
export type CustomScript = z.infer<typeof customScriptSchema>;
export function unsupportedIds(sheet: Pick<Script, 'characterIds'>) {
  return sheet.characterIds.filter((id) => !available.has(id));
}

// Only library entries may hold unsupported roles. Never relax game, bag or handout validation.
export const importedId = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{1,64}$/)
  .refine((id) => id !== '_meta');
const saved = customScriptSchema.extend({
  archived: z.boolean().default(false),
  addedAt: z.string().datetime().optional(),
});
export const librarySheetSchema = z.union([
  saved,
  saved.extend({
    imported: z.literal(true),
    characterIds: z
      .array(importedId)
      .min(1)
      .max(200)
      .refine((ids) => new Set(ids).size === ids.length),
  }),
]);
export type LibrarySheet = z.infer<typeof librarySheetSchema>;

export function matchesSheet(item: { scriptId: string; customScript?: CustomScript | undefined }) {
  return item.customScript
    ? item.scriptId === item.customScript.id
    : !item.scriptId.startsWith('custom-');
}

// A public handout is self-contained. Never include a host, a game ID, or a deal.
const handout = customScriptSchema
  .pick({ characterIds: true, author: true })
  .extend({ name: title });
export function sheetFragment(sheet: Script) {
  return (
    '#' +
    encodeURIComponent(
      JSON.stringify([sheet.name, sheet.characterIds, ...(sheet.author ? [sheet.author] : [])]),
    )
  );
}
export function readHandout(hash: string): Script | undefined {
  if (hash.length > 4096) return;
  try {
    const pair: unknown = JSON.parse(decodeURIComponent(hash.slice(1)));
    if (!Array.isArray(pair) || (pair.length !== 2 && pair.length !== 3)) return;
    const result = handout.safeParse({
      name: pair[0],
      characterIds: pair[1],
      ...(pair.length === 3 && { author: pair[2] }),
    });
    if (result.success) return { ...result.data, id: 'handout' };
  } catch {
    /* An incomplete link cannot be used. */
  }
}

export function scriptFile(script: Script) {
  return JSON.stringify(
    [
      { id: '_meta', name: script.name, ...(script.author && { author: script.author }) },
      ...script.characterIds,
    ],
    null,
    2,
  );
}
