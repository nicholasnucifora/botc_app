import { getCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import { evilInfoWith } from '../selectors/storyteller';
import type { OutsiderChoices } from '../model/events';
import { characterModule } from '../characters/registry';
import { bagCounts, baseTeamCounts, legalTeamCounts, MIN_PLAYERS, MAX_PLAYERS } from './counts';

export const sheetTeams = ['townsfolk', 'outsider', 'minion', 'demon'] as const;
export const sheetLabels = {
  townsfolk: 'Townsfolk',
  outsider: 'Outsiders',
  minion: 'Minions',
  demon: 'Demons',
};
export const standardTargets = { townsfolk: 13, outsider: 4, minion: 4, demon: 4 };

function* groups(ids: string[], size: number, offset = 0): Generator<string[]> {
  if (!size) {
    yield [];
    return;
  }
  for (let i = offset; i <= ids.length - size; i++) {
    for (const rest of groups(ids, size - 1, i + 1)) yield [ids[i]!, ...rest];
  }
}

// One legal ordinary setup is enough. Minions without setup changes are interchangeable here.
export function ordinarySetup(
  sheet: Script,
  count: number,
  kept: readonly string[] = [],
  extras: readonly string[] = [],
  choices?: OutsiderChoices,
) {
  if (count < MIN_PLAYERS || count > MAX_PLAYERS || extras.includes('pope')) return;
  const pinned = bagCounts(kept);
  if (kept.some((id) => !sheet.characterIds.includes(id)) || new Set(kept).size !== kept.length)
    return;
  const pool = bagCounts(sheet.characterIds);
  const base = baseTeamCounts(count);
  const spareGood = pool.townsfolk + pool.outsider - base.townsfolk - base.outsider;
  const bluffs = evilInfoWith(count, extras) ? 3 : 0;
  if (!pool.demon || pool.minion < base.minion || spareGood < bluffs) return;
  const ofTeam = (team: string) =>
    sheet.characterIds.filter((id) => getCharacter(id).team === team);
  const modifies = (id: string) => {
    const m = characterModule(id);
    return kept.includes(id) || m.setupChoices || m.setupModifier;
  };
  const minions = ofTeam('minion');
  const candidates = [
    ...minions.filter(modifies),
    ...minions.filter((id) => !modifies(id)).slice(0, base.minion),
  ];
  for (const demon of ofTeam('demon')) {
    for (const group of groups(candidates, base.minion)) {
      const evil = [demon, ...group];
      if (
        kept.some(
          (id) => ['minion', 'demon'].includes(getCharacter(id).team) && !evil.includes(id),
        ) ||
        minions.some(
          (id) =>
            choices?.[id] !== undefined && characterModule(id).setupChoices && !evil.includes(id),
        )
      )
        continue;
      for (const split of legalTeamCounts(count, evil, extras, sheet, choices)) {
        if (split.townsfolk < pinned.townsfolk || split.outsider < pinned.outsider) continue;
        const forcedDrunk =
          kept.includes('drunk') ||
          (sheet.characterIds.includes('drunk') && split.outsider === pool.outsider);
        if (forcedDrunk && (pool.townsfolk === split.townsfolk || spareGood === bluffs)) continue;
        const selected = (team: 'townsfolk' | 'outsider') =>
          ofTeam(team)
            .filter((id) => kept.includes(id) || id !== 'drunk' || forcedDrunk)
            .sort((a, b) => Number(kept.includes(b)) - Number(kept.includes(a)))
            .slice(0, split[team]);
        return [...evil, ...selected('townsfolk'), ...selected('outsider')];
      }
    }
  }
}

export function sheetSizes(sheet: Script) {
  const sizes: number[] = [];
  for (let n = MIN_PLAYERS; n <= MAX_PLAYERS; n++) if (ordinarySetup(sheet, n)) sizes.push(n);
  return sizes;
}

export function sizeLabel(sizes: number[]) {
  const ranges: string[] = [];
  for (let i = 0; i < sizes.length; i++) {
    const start = sizes[i]!;
    while (sizes[i + 1] === sizes[i]! + 1) i++;
    ranges.push(start === sizes[i] ? String(start) : start + '–' + sizes[i]);
  }
  return ranges.join(', ');
}
