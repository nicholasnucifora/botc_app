import { canCopy, copyIssue, extraOutsiders } from './pope';
import { findCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import type { OutsiderChoices } from '../model/events';
import { characterModule } from '../characters/registry';
import type { CharacterId } from '../model/types';

/** How many of each character type go in the bag. Travellers are never counted. */
export interface TeamCounts {
  townsfolk: number;
  outsider: number;
  minion: number;
  demon: number;
}

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 15;
export const MAX_TRAVELLERS = 5;

export { EVIL_INFO_MIN_PLAYERS } from '../selectors/storyteller';

/** The official setup table (printed on every script sheet). */
const BASE_COUNTS: Readonly<Record<number, TeamCounts>> = {
  5: { townsfolk: 3, outsider: 0, minion: 1, demon: 1 },
  6: { townsfolk: 3, outsider: 1, minion: 1, demon: 1 },
  7: { townsfolk: 5, outsider: 0, minion: 1, demon: 1 },
  8: { townsfolk: 5, outsider: 1, minion: 1, demon: 1 },
  9: { townsfolk: 5, outsider: 2, minion: 1, demon: 1 },
  10: { townsfolk: 7, outsider: 0, minion: 2, demon: 1 },
  11: { townsfolk: 7, outsider: 1, minion: 2, demon: 1 },
  12: { townsfolk: 7, outsider: 2, minion: 2, demon: 1 },
  13: { townsfolk: 9, outsider: 0, minion: 3, demon: 1 },
  14: { townsfolk: 9, outsider: 1, minion: 3, demon: 1 },
  15: { townsfolk: 9, outsider: 2, minion: 3, demon: 1 },
};

/** Counts before any setup abilities, for a number of non-Traveller players. */
export function baseTeamCounts(playerCount: number): TeamCounts {
  const counts = BASE_COUNTS[playerCount];
  if (!counts) {
    throw new RangeError(
      `${playerCount} players is outside ${MIN_PLAYERS}–${MAX_PLAYERS} (Travellers not counted)`,
    );
  }
  return { ...counts };
}

interface Adjustment {
  id: CharacterId;
  delta: number;
  /** The Storyteller can set one of these directly, or let their picks determine it. */
  choices?: readonly (-1 | 0 | 1)[];
}
interface CountPlan {
  counts: TeamCounts;
  changes: Adjustment[];
}

const BOTH = [-1, 1] as const;
const OPTIONAL = [-1, 0, 1] as const;

/** Carry each change alongside the totals so opposite effects are still visible. */
function countPlans(
  playerCount: number,
  inPlay: Iterable<CharacterId>,
  extras: readonly CharacterId[],
) {
  const ids = [...inPlay];
  const roles = [...new Set(ids)].sort().map(characterModule);
  const add = (
    plan: CountPlan,
    id: string,
    counts: TeamCounts,
    choices?: Adjustment['choices'],
  ): CountPlan => ({
    counts,
    changes: [...plan.changes, { id, delta: counts.outsider - plan.counts.outsider, choices }],
  });
  let fixed: CountPlan = { counts: baseTeamCounts(playerCount), changes: [] };
  // A zero base is special. The Vigormortis may remove an added token, or go
  // first while the pile is empty. Tapping characters or seating in a different
  // order must never make a prepared bag illegal.
  const lateVigor = fixed.counts.outsider === 0 && roles.some((r) => r.id === 'vigormortis');
  for (const role of roles)
    if (role.setupModifier && !(lateVigor && role.id === 'vigormortis'))
      fixed = add(fixed, role.id, role.setupModifier(fixed.counts));
  let plans = [fixed];
  for (const { id, setupChoices } of roles)
    if (setupChoices)
      plans = plans.flatMap((p) => setupChoices(p.counts).map((c) => add(p, id, c, BOTH)));
  for (const id of new Set(extras)) {
    const variants = characterModule(id).setupVariants;
    if (variants)
      plans = plans.flatMap((p) =>
        [p.counts, ...variants(p.counts)].map((c) => add(p, id, c, OPTIONAL)),
      );
  }
  if (lateVigor) {
    const remove = characterModule('vigormortis').setupModifier!;
    const alternatives = plans.some((p) => p.counts.outsider > 0) ? ([-1, 0] as const) : undefined;
    plans = plans.flatMap((p) => {
      const changed = add(p, 'vigormortis', remove(p.counts), alternatives);
      return p.counts.outsider > 0
        ? [changed, add(p, 'vigormortis', p.counts, alternatives)]
        : [changed];
    });
  }
  const extra = extraOutsiders(ids, extras);
  if (extra)
    plans = plans.map((p) =>
      add(p, 'pope', {
        ...p.counts,
        outsider: p.counts.outsider + extra,
        townsfolk: p.counts.townsfolk - extra,
      }),
    );
  return plans;
}

function matches(plan: CountPlan, picks: OutsiderChoices) {
  return plan.changes.every(
    (c) => !c.choices || picks[c.id] === undefined || picks[c.id] === c.delta,
  );
}

/** Counts only the four types on the setup sheet. Travellers sit outside it. */
export function bagCounts(ids: Iterable<CharacterId>): TeamCounts {
  const counts: TeamCounts = { townsfolk: 0, outsider: 0, minion: 0, demon: 0 };
  for (const id of ids) {
    const team = findCharacter(id)?.team;
    if (team && team in counts) counts[team as keyof TeamCounts]++;
  }
  return counts;
}
export function splitProblem(ids: readonly string[], extras: readonly string[]) {
  return extraOutsiders(ids, extras) > 0
    ? 'Each extra Outsider needs a Townsfolk slot and an original Outsider to copy. Check the split before adding copies.'
    : 'This split doesn’t fit the script. Change the Outsider choices.';
}

function fits({ counts, changes }: CountPlan, limit?: TeamCounts) {
  const extra = changes.find((c) => c.id === 'pope')?.delta ?? 0;
  // Keep impossible plans visible in the counts sheet so the Storyteller can change them.
  if (extra && (counts.outsider <= extra || counts.townsfolk < 0)) return false;
  if (!limit) return true;
  return (Object.keys(limit) as (keyof TeamCounts)[]).every(
    (k) => counts[k] >= 0 && counts[k] <= limit[k] + (k === 'outsider' ? extra : 0),
  );
}

/** Every legal set of counts, optionally limited to the characters printed on this sheet. */
export function legalTeamCounts(
  playerCount: number,
  inPlay: Iterable<CharacterId>,
  storytellerCharacters: readonly CharacterId[] = [],
  script?: Script,
  picks: OutsiderChoices = {},
): TeamCounts[] {
  const limit = script && bagCounts(new Set(script.characterIds));
  return countPlans(playerCount, inPlay, storytellerCharacters)
    .filter((p) => matches(p, picks) && fits(p, limit))
    .map((p) => p.counts);
}

export function duplicateCharacter(ids: readonly string[], extras: readonly string[] = []) {
  const duplicate = ids.find((id, i) => ids.indexOf(id) !== i && !canCopy(id, extras));
  return duplicate
    ? `Include ${findCharacter(duplicate)?.name ?? duplicate} only once. Choose a different character.`
    : copyIssue(ids, extras);
}

export function changeOutsiderChoice(
  picks: OutsiderChoices | undefined,
  id: string,
  delta: -1 | 0 | 1 | undefined,
) {
  const next = { ...picks };
  if (delta === undefined) delete next[id];
  else next[id] = delta;
  return next;
}

/** The pinned counts are a live target. Without an explicit choice, follow the tokens
 * as soon as they rule out a count, even if the rest of the bag is incomplete. */
export function bagCountGuide(
  script: Script,
  playerCount: number,
  ids: readonly string[],
  extras: readonly string[],
  actual: TeamCounts,
  picks: OutsiderChoices = {},
) {
  if (playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) return null;
  const base = baseTeamCounts(playerCount);
  const plans = countPlans(playerCount, ids, extras);
  const limit = bagCounts(new Set(script.characterIds));
  const allowed = plans.filter((p) => fits(p, limit));
  const chosen = allowed.filter((p) => matches(p, picks));
  const fitting = chosen.filter(
    ({ counts: c }) => c.outsider >= actual.outsider && c.townsfolk >= actual.townsfolk,
  );
  const candidates = fitting.length ? fitting : chosen;
  const target = candidates[0];
  const first = target ?? allowed[0] ?? plans[0];
  const copies = extraOutsiders(ids, extras);
  const changes = (first?.changes ?? []).map((change, i) => {
    const { id, choices } = change;
    const unique = new Set(candidates.map((p) => p.changes[i]!.delta));
    const selected = choices ? picks[id] : undefined;
    const name = findCharacter(id)?.name ?? id;
    const options = choices?.map((delta) => {
      const withChoice = changeOutsiderChoice(picks, id, delta);
      const possible = plans.filter((p) => matches(p, withChoice));
      if (possible.some((p) => fits(p, limit))) return { delta, reason: null };
      const conflict = first?.changes.find(
        (other) =>
          other.id !== id &&
          picks[other.id] !== undefined &&
          allowed.some((p) => matches(p, changeOutsiderChoice(withChoice, other.id, undefined))),
      );
      const minimum = Math.min(...possible.map((p) => p.counts.outsider));
      let reason = 'There aren’t enough different characters for this split.';
      if (conflict)
        reason = `Change the ${findCharacter(conflict.id)?.name ?? conflict.id} choice first.`;
      else if (copies && possible.length && possible.every((p) => p.counts.outsider <= copies))
        reason = 'Pope needs an original Outsider to copy.';
      else if (copies && possible.length && possible.every((p) => p.counts.townsfolk < 0))
        reason = 'Remove an extra copy to free a Townsfolk slot.';
      else if (possible.length && minimum - copies > limit.outsider)
        reason = copies
          ? `You’d need ${minimum - copies} different Outsiders before adding copies. ${script.name} has ${limit.outsider}.`
          : `You’d need ${minimum} Outsiders. ${script.name} has ${limit.outsider}, and each can appear only once.`;
      else if (delta === -1) reason = 'There’s no Outsider to remove.';
      return { delta, reason };
    });
    return {
      id,
      name,
      selected,
      options,
      explanation:
        id === 'vigormortis' && options
          ? 'Starting with no Outsiders, apply the Vigormortis after additions to remove one (−1), or first to remove none (Same). Tell the group how you handle setup order without revealing the bag.'
          : undefined,
      delta: selected ?? (!choices || unique.size === 1 ? change.delta : null),
    };
  });
  return {
    base,
    playerCount,
    expected: target?.counts ?? null,
    changes,
    problem: target ? null : splitProblem(ids, extras),
  };
}

export function sameCounts(a: TeamCounts, b: TeamCounts): boolean {
  return (
    a.townsfolk === b.townsfolk &&
    a.outsider === b.outsider &&
    a.minion === b.minion &&
    a.demon === b.demon
  );
}

export function expectedTeamCounts(playerCount: number, inPlay: Iterable<CharacterId>): TeamCounts {
  let counts = baseTeamCounts(playerCount);
  for (const id of [...new Set(inPlay)].sort()) {
    const modifier = characterModule(id).setupModifier;
    if (modifier) counts = modifier(counts);
  }
  return counts;
}
