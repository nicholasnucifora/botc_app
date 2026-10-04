import { z } from 'zod';

/**
 * Schemas for the official data files published by The Pandemonium Institute
 * (https://github.com/ThePandemoniumInstitute/botc-release/tree/main/resources/data)
 * and for scripts in the official script-tool JSON format.
 *
 * Shared by the sync script (validates downloads) and the app (types).
 */

export const TEAMS = [
  'townsfolk',
  'outsider',
  'minion',
  'demon',
  'traveller',
  'fabled',
  'loric',
] as const;
export const teamSchema = z.enum(TEAMS);
export type Team = z.infer<typeof teamSchema>;

export const specialSchema = z
  .object({
    type: z.string(),
    name: z.string(),
    value: z.union([z.string(), z.number()]).optional(),
    time: z.string().optional(),
    global: z.string().optional(),
  })
  .loose();

export const characterDefSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  team: teamSchema,
  edition: z.string(),
  ability: z.string(),
  flavor: z.string().optional(),
  firstNightReminder: z.string().optional(),
  otherNightReminder: z.string().optional(),
  reminders: z.array(z.string()).default([]),
  remindersGlobal: z.array(z.string()).optional(),
  setup: z.boolean().default(false),
  special: z.array(specialSchema).optional(),
});
export type CharacterDef = z.infer<typeof characterDefSchema>;

/** Keys we model. The sync script warns when the official data grows new ones. */
export const KNOWN_CHARACTER_KEYS: ReadonlySet<string> = new Set(
  Object.keys(characterDefSchema.shape),
);

export const rolesFileSchema = z.array(characterDefSchema);

export const nightSheetSchema = z.object({
  firstNight: z.array(z.string()).min(1),
  otherNight: z.array(z.string()).min(1),
});
export type NightSheet = z.infer<typeof nightSheetSchema>;

/** Night-sheet entries that are not characters. */
export const SPECIAL_NIGHT_STEPS = ['dusk', 'minioninfo', 'demoninfo', 'dawn'] as const;
export type SpecialNightStep = (typeof SPECIAL_NIGHT_STEPS)[number];

export const jinxesFileSchema = z.array(
  z.object({
    id: z.string(),
    jinx: z.array(z.object({ id: z.string(), reason: z.string() })),
  }),
);
export type JinxesFile = z.infer<typeof jinxesFileSchema>;

export const officialMetaSchema = z.object({
  source: z.string(),
  commit: z.string().nullable(),
  fetchedAt: z.string(),
});
export type OfficialMeta = z.infer<typeof officialMetaSchema>;

// --- Scripts (official script-tool JSON format) -------------------------------------------

export const scriptMetaSchema = z
  .object({
    id: z.literal('_meta'),
    name: z.string().min(1),
    author: z.string().optional(),
    firstNight: z.array(z.string()).optional(),
    otherNight: z.array(z.string()).optional(),
  })
  .loose();

/** A script file: a `_meta` entry plus character ids, either as strings or `{ id }` objects. */
export const scriptFileSchema = z.array(
  z.union([z.string(), scriptMetaSchema, z.object({ id: z.string() }).loose()]),
);
export type ScriptFile = z.infer<typeof scriptFileSchema>;
