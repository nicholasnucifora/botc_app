import { getCharacter } from '../../data/characters';
import type { GameState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';

/**
 * A bit of a note: words, a player (the app shows their character's icon, their name and photo),
 * or a character (its icon). So a note can say "If [Imp] Zac dies…" rather than "Zac (seat 10)
 * is the Imp: if…".
 */
export type NotePart =
  | string
  /** `role`: show their character's icon too (default: wherever the note is shown decides). */
  | { player: PlayerId; role?: boolean }
  | { character: CharacterId }
  /** Picked out to skim, in bold and colour: see `Emphasis`. */
  | { em: readonly NotePart[]; tone: Emphasis };

/**
 * What picked-out words are: "continues", the game carries on (green); "ends", the game ends
 * (red); "strong", something else that matters a lot, like "they die" (amber).
 */
export type Emphasis = 'continues' | 'ends' | 'strong';

/** Words that say the game carries on: continues('the game continues and ', who(heir), …). */
export const continues = (...parts: NotePart[]): NotePart => ({ em: parts, tone: 'continues' });
/** Words that say the game ends: ends(wins('good')). */
export const ends = (...parts: NotePart[]): NotePart => ({ em: parts, tone: 'ends' });
/** Something else that matters a lot: strong('they die'). */
export const strong = (...parts: NotePart[]): NotePart => ({ em: parts, tone: 'strong' });
/** "the game ends and good wins" */
export const wins = (team: 'good' | 'evil') => `the game ends and ${team} wins`;

/** A player in a note. */
export const who = (player: PlayerId | { id: PlayerId }): NotePart => ({
  player: typeof player === 'string' ? player : player.id,
});

/** A character in a note, as its icon. */
export const role = (characterId: CharacterId): NotePart => ({ character: characterId });

/** Players in a note: "Ann and Ben", "Ann, Ben and Cat" (or "Ann or Ben"). */
export function listOf(
  players: ReadonlyArray<PlayerId | { id: PlayerId }>,
  last: ' and ' | ' or ' = ' and ',
): NotePart[] {
  return players.flatMap((p, i) => [
    ...(i === 0 ? [] : [i === players.length - 1 ? last : ', ']),
    who(p),
  ]);
}

/** Writes a note: note`If ${who(demon)} dies, good wins.` Lists of parts are spliced in. */
export function note(
  strings: TemplateStringsArray,
  ...values: Array<NotePart | readonly NotePart[] | number>
): NotePart[] {
  const parts: NotePart[] = [];
  const add = (part: NotePart) => {
    const last = parts[parts.length - 1];
    if (typeof part === 'string' && typeof last === 'string') parts[parts.length - 1] = last + part;
    else if (part !== '') parts.push(part);
  };
  strings.forEach((text, i) => {
    add(text);
    if (i >= values.length) return;
    const value = values[i]!;
    if (typeof value === 'number') add(String(value));
    else if (Array.isArray(value)) (value as readonly NotePart[]).forEach(add);
    else add(value as NotePart);
  });
  return parts;
}

/** A note in plain words, names instead of icons (for tests and anything that needs text). */
export function noteText(parts: readonly NotePart[], state: GameState): string {
  return parts
    .map((part): string =>
      typeof part === 'string'
        ? part
        : 'player' in part
          ? (state.players[part.player]?.name ?? '?')
          : 'em' in part
            ? noteText(part.em, state)
            : getCharacter(part.character).name,
    )
    .join('');
}

/** The players a note names, picked-out words included. */
export function playersOf(parts: readonly NotePart[]): PlayerId[] {
  return parts.flatMap((part): PlayerId[] =>
    typeof part === 'string'
      ? []
      : 'player' in part
        ? [part.player]
        : 'em' in part
          ? playersOf(part.em)
          : [],
  );
}

/**
 * Players and characters inside notes written as text (the night's brief): the app draws them as
 * photos and icons (`partsOf`), so no "(seat 4)". `noteText` gives the names back.
 */
export const playerMark = (id: PlayerId) => `⟪p:${id}⟫`;
/** A player whose character matters here (the Recluse), drawn with its icon too. */
export const playerWithRoleMark = (id: PlayerId) => `⟪r:${id}⟫`;
/** A character, drawn as its icon. */
export const characterMark = (id: CharacterId) => `⟪c:${id}⟫`;

/** Text with marks in it, as note parts. */
export function partsOf(text: string): NotePart[] {
  const parts: NotePart[] = [];
  let at = 0;
  for (const match of text.matchAll(/⟪([prc]):([^⟫]+)⟫/g)) {
    if (match.index > at) parts.push(text.slice(at, match.index));
    const [, kind, id] = match;
    parts.push(
      kind === 'c' ? { character: id! } : { player: id!, ...(kind === 'r' && { role: true }) },
    );
    at = match.index + match[0].length;
  }
  if (at < text.length) parts.push(text.slice(at));
  return parts;
}

/**
 * A message with players' names in it, as note parts: each seated player's name (or "Mia (seat
 * 3)", when two share a name) becomes that player, as do marks, so the app can show their photo
 * by it. Names match exactly, as whole words; a name two players share without a seat stays text.
 */
export function playersIn(text: string, state: GameState): NotePart[] {
  const parts = partsOf(text);
  const seated = state.seating.flatMap((id) => (state.players[id] ? [state.players[id]] : []));
  const names = [...new Set(seated.map((p) => p.name).filter(Boolean))].sort(
    (a, b) => b.length - a.length,
  );
  if (names.length === 0) return parts;
  const escaped = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(${escaped.join('|')})(?: \\(seat (\\d+)\\))?(?![\\p{L}\\p{N}])`,
    'gu',
  );
  return parts.flatMap((part): NotePart[] => {
    if (typeof part !== 'string') return [part];
    const out: NotePart[] = [];
    let at = 0;
    for (const match of part.matchAll(pattern)) {
      const [whole, name, seat] = match;
      const byName = seated.filter((p) => p.name === name);
      const id = seat ? state.seats[Number(seat) - 1] : byName.length === 1 ? byName[0]!.id : null;
      if (!id || state.players[id]?.name !== name) continue;
      if (match.index > at) out.push(part.slice(at, match.index));
      out.push({ player: id });
      at = match.index + whole.length;
    }
    if (at < part.length) out.push(part.slice(at));
    return out;
  });
}
