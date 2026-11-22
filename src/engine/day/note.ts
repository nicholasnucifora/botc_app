import { getCharacter } from '../../data/characters';
import type { GameState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';

/**
 * A bit of a note: words, a player (the app shows their character's icon, their name and photo),
 * or a character (its icon). So a note can say "If [Imp] Zac dies…" rather than "Zac (seat 10)
 * is the Imp: if…".
 */
export type NotePart = string | { player: PlayerId } | { character: CharacterId };

/** A player in a note. */
export const who = (player: PlayerId | { id: PlayerId }): NotePart => ({
  player: typeof player === 'string' ? player : player.id,
});

/** A character in a note, as its icon. */
export const role = (characterId: CharacterId): NotePart => ({ character: characterId });

/** Players in a note: "Ann and Ben", "Ann, Ben and Cat". */
export function listOf(players: ReadonlyArray<PlayerId | { id: PlayerId }>): NotePart[] {
  return players.flatMap((p, i) => [
    ...(i === 0 ? [] : [i === players.length - 1 ? ' and ' : ', ']),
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
    .map((part) =>
      typeof part === 'string'
        ? part
        : 'player' in part
          ? (state.players[part.player]?.name ?? '?')
          : getCharacter(part.character).name,
    )
    .join('');
}
