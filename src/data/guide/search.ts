import { getCharacter } from '../characters';
import { getScript } from '../scripts';
import {
  MAKING_A_BAG,
  RUNNING_A_GAME,
  SCRIPT_ADVICE,
  type AdviceSection,
  type ExampleBag,
} from './advice';
import { CHARACTER_GUIDE } from './characters';
import { INSTALL } from './install';
import { TERMS } from './terms';

/** Something in the guide that matches a search. */
export type GuideHit =
  | { kind: 'word'; termId: string }
  | { kind: 'character'; characterId: string }
  /** Advice, with only the points that match (all of them if the title does). */
  | { kind: 'advice'; title: string; points: readonly string[] }
  | { kind: 'example'; scriptId: string; example: ExampleBag };

/** Lower case, accents off, straight quotes: so "devils advocate" finds "Devil’s Advocate". */
export function normalise(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘']/g, '')
    .replace(/[“”]/g, '"')
    .toLowerCase();
}

/**
 * Searches the whole guide: the words, every character (ability, how to run it, edge cases),
 * the advice and the example bags. Every word of the search has to be there; names and titles
 * that match come before mentions.
 */
export function searchGuide(query: string): GuideHit[] {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const has = (...texts: readonly string[]) => {
    const text = normalise(texts.join(' '));
    return words.every((w) => text.includes(w));
  };
  /** Title matches first, then the rest. */
  const ranked = <T>(items: readonly T[], title: (t: T) => string, all: (t: T) => string[]) => [
    ...items.filter((t) => has(title(t))),
    ...items.filter((t) => !has(title(t)) && has(title(t), ...all(t))),
  ];

  const words_ = ranked(
    TERMS,
    (t) => t.word,
    (t) => [t.means, t.example ?? ''],
  ).map((t): GuideHit => ({ kind: 'word', termId: t.id }));

  const characters = ranked(
    Object.keys(CHARACTER_GUIDE),
    (id) => getCharacter(id).name,
    (id) => {
      const guide = CHARACTER_GUIDE[id]!;
      return [getCharacter(id).ability, guide.tip, ...guide.run, ...guide.edge];
    },
  ).map((id): GuideHit => ({ kind: 'character', characterId: id }));

  const sections: AdviceSection[] = [
    {
      title: INSTALL.title,
      points: [
        INSTALL.why,
        `On Android: ${INSTALL.android.join(' ')}`,
        `On an iPhone: ${INSTALL.apple.join(' ')} ${INSTALL.appleNote}`,
        INSTALL.other,
      ],
    },
    ...RUNNING_A_GAME,
    ...MAKING_A_BAG,
    ...SCRIPT_ADVICE.map((a) => ({
      title: getScript(a.scriptId).name,
      points: [a.about, ...a.points],
    })),
  ];
  const advice = sections.flatMap((section): GuideHit[] => {
    const points = has(section.title)
      ? section.points
      : section.points.filter((p) => has(section.title, p));
    return points.length > 0 ? [{ kind: 'advice', title: section.title, points }] : [];
  });

  const examples = SCRIPT_ADVICE.flatMap((a) =>
    a.examples
      .filter((example) =>
        has(
          example.title,
          getScript(a.scriptId).name,
          example.why,
          example.watch,
          ...example.characterIds.map((id) => getCharacter(id).name),
        ),
      )
      .map((example): GuideHit => ({ kind: 'example', scriptId: a.scriptId, example })),
  );

  return [...words_, ...characters, ...advice, ...examples];
}
