import { newId } from '../../../app/ids';
import { sameName, type Friend } from '../../../app/persistence/db';
import type { Place } from '../../../engine/history/people';
import type { PersonRef } from '../../../engine/model/state';

/**
 * Finding a game's people on another host's players list. Who someone is there is always the
 * person's answer, never guessed: two lists can both have a Michael who isn't the same one.
 */

/** Who's been put in each place so far, by its key. */
export type Matches = ReadonlyMap<string, Friend>;

/**
 * Puts someone in a place. If they were in another one, whoever was here goes there instead, as
 * when two people swap seats. Anyone else who was here is free again.
 */
export function put(matches: Matches, key: string, person: Friend): Matches {
  const next = new Map(matches);
  const from = [...matches].find(([, p]) => p.id === person.id)?.[0];
  const was = matches.get(key);
  if (from !== undefined) next.delete(from);
  if (from !== undefined && was && from !== key) next.set(from, was);
  next.set(key, person);
  return next;
}

export function takeOff(matches: Matches, key: string): Matches {
  const next = new Map(matches);
  next.delete(key);
  return next;
}

/** The next place with nobody in it, going round from this one. Null once they're all filled. */
export function nextEmpty(
  places: readonly Place[],
  matches: Matches,
  after: string | null,
): string | null {
  const start = places.findIndex((p) => p.key === after) + 1;
  const round = [...places.slice(start), ...places.slice(0, start)];
  return round.find((p) => !matches.has(p.key))?.key ?? null;
}

/**
 * Everyone in the game whose name isn't on the other list, ready to be added to it: not coming
 * next time, and with the photo they have here.
 */
export function newcomers(
  places: readonly Place[],
  theirs: readonly Friend[],
  photoOf: (person: PersonRef) => string | undefined,
): Friend[] {
  return places
    .filter(({ person }) => !theirs.some((f) => sameName(f.name, person.name)))
    .map(({ person }) => {
      const photo = photoOf(person);
      return newcomer(person.name, photo);
    });
}

export function newcomer(name: string, photo?: string): Friend {
  return {
    id: newId(),
    name: name.trim(),
    active: false,
    addedAt: new Date().toISOString(),
    ...(photo && { photo }),
  };
}

/**
 * Who to offer for a place: whoever has the same name first, then anyone with a similar one
 * ("Michael" and "Michael Kid"), then the others who look to have played, then everyone else.
 * It's only the order they're shown in: who it was is up to the person.
 */
export function likeliestFirst(
  people: readonly Friend[],
  name: string,
  /** The names of everyone still to be found. */
  toFind: readonly string[] = [],
): Friend[] {
  const words = (text: string) => text.trim().toLowerCase().split(/\s+/);
  const likeness = (other: string) => {
    if (sameName(other, name)) return 2;
    const [a, b] = [words(other), words(name)];
    return a[0]!.startsWith(b[0]!) || b[0]!.startsWith(a[0]!) ? 1 : 0;
  };
  const played = (other: string) => (toFind.some((n) => sameName(n, other)) ? 1 : 0);
  return [...people].sort(
    (a, b) =>
      likeness(b.name) - likeness(a.name) ||
      played(b.name) - played(a.name) ||
      a.name.localeCompare(b.name),
  );
}
