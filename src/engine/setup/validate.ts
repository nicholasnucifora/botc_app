import { stormIssue } from '../characters/storyteller/stormCatcher';
import { canCopy, copyIssue, popeBluff } from './pope';
import { knavesIssue } from '../characters/storyteller/knaves';
import { withSupplement } from './bootlegger';
import { findCharacter, getCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import { characterModule } from '../characters/registry';
import type { GameState } from '../model/state';
import type { CharacterId } from '../model/types';
import {
  characterOf,
  countTeams,
  isTraveller,
  playerLabel,
  seatedPlayers,
} from '../selectors/players';
import { registersAs } from '../selectors/registration';
import {
  EVIL_INFO_MIN_PLAYERS,
  legalTeamCounts,
  MAX_PLAYERS,
  MAX_TRAVELLERS,
  MIN_PLAYERS,
  sameCounts,
  splitProblem,
  type TeamCounts,
} from './counts';
import { hasStorytellerCharacter, startingEvilInfo } from '../selectors/storyteller';
import { validateBag } from './bag';
import { revolutionaryProblem } from '../characters/storyteller/revolutionary';
import type { SetupContext, SetupIssue } from './issues';

/**
 * Checks a game's setup against the rules (docs/RULES_TROUBLE_BREWING.md §1). Errors block
 * starting the game; warnings are shown but don't.
 */
export function validateSetup(state: GameState, script: Script, fibbinFor?: string): SetupIssue[] {
  script = withSupplement(script, state.bootlegger);
  const players = seatedPlayers(state);
  const ctx: SetupContext = {
    ...(fibbinFor && { fibbinFor }),
    state,
    script,
    players,
    withCharacter: (id) => players.filter((p) => p.characterId === id),
    believing: (id) => players.filter((p) => p.believedCharacterId === id),
    registersAs: (player, id) => registersAs(player, id, state),
    label: (id) => playerLabel(state, id),
  };

  const issues = [
    ...validateBag(state, script),
    ...checkPlayers(ctx),
    ...checkCharacters(ctx),
    ...checkBluffs(ctx),
  ];

  // Character-specific checks, for every character someone has, believes they have, or whose
  // ability they gained (an Apprentice's Washerwoman info).
  const involved = new Set<CharacterId>();
  for (const p of players) {
    if (p.characterId) involved.add(p.characterId);
    if (p.believedCharacterId) involved.add(p.believedCharacterId);
    if (p.gainedAbility) involved.add(p.gainedAbility);
  }
  for (const id of involved) issues.push(...(characterModule(id).validateSetup?.(ctx) ?? []));
  const storm =
    state.phase.kind === 'setup' &&
    stormIssue(script, state.storytellerCharacters, state.stormCatcher);
  if (storm)
    issues.push({ section: 'bag', topic: 'stormcatcher', severity: 'error', message: storm });
  const knaves = state.phase.kind === 'setup' && knavesIssue(state);
  if (knaves) issues.push({ section: 'bag', topic: 'knaves', severity: 'error', message: knaves });
  const problem = revolutionaryProblem(state);
  if (problem)
    issues.push({
      section: 'grimoire',
      topic: 'revolutionary',
      severity: 'error',
      message: problem,
    });

  if (
    state.phase.kind === 'setup' &&
    hasStorytellerCharacter(state, 'angel') &&
    !state.angelProtected.length
  ) {
    issues.push({
      section: 'prep',
      topic: 'angel',
      severity: 'error',
      message:
        'Choose who the Angel protects with their consent, or remove the Angel from Fabled & Loric.',
    });
  }
  return issues;
}

export function hasBlockingIssues(issues: readonly SetupIssue[]): boolean {
  return issues.some((i) => i.severity === 'error');
}

function checkPlayers({ state, players, label }: SetupContext): SetupIssue[] {
  const issues: SetupIssue[] = [];
  const empty = state.seats.flatMap((id, i) => (id === null ? [i + 1] : []));
  if (empty.length > 0) {
    issues.push({
      severity: 'error',
      section: 'grimoire',
      message: `${empty.length === 1 ? `Seat ${empty[0]} is` : `Seats ${empty.join(', ')} are`} empty. Choose who sits there, or remove the seat.`,
    });
  }
  if (state.seats.length === 0) {
    return [{ severity: 'error', section: 'grimoire', message: 'Add seats for the players.' }];
  }
  for (const p of players) {
    if (!p.name.trim()) {
      issues.push({
        severity: 'error',
        section: 'grimoire',
        message: `${label(p.id)} needs a name.`,
        playerIds: [p.id],
      });
    }
  }
  const byName = Map.groupBy(
    players.filter((p) => p.name.trim()),
    (p) => p.name.trim().toLowerCase(),
  );
  for (const group of byName.values()) {
    if (group.length > 1) {
      issues.push({
        severity: 'warning',
        section: 'grimoire',
        message: `Two players share a name: ${group.map((p) => label(p.id)).join(', ')}. Consider adding an initial.`,
        playerIds: group.map((p) => p.id),
      });
    }
  }
  return issues;
}

function checkCharacters(ctx: SetupContext): SetupIssue[] {
  const { players, script, label } = ctx;
  const issues: SetupIssue[] = [];
  const error = (message: string, playerIds?: string[]) =>
    issues.push({
      severity: 'error',
      section: 'grimoire',
      message,
      ...(playerIds && { playerIds }),
    });

  const unassigned = players.filter((p) => !p.characterId);
  if (unassigned.length > 0) {
    error(
      `${unassigned.length === 1 ? '1 player has' : `${unassigned.length} players have`} no character yet: ${unassigned.map((p) => p.name || 'unnamed').join(', ')}.`,
      unassigned.map((p) => p.id),
    );
  }

  const travellers = players.filter(isTraveller);
  // Every seat will hold a player, so count seats (empty ones are reported separately).
  const counted = ctx.state.seats.length - travellers.length;
  if (counted < MIN_PLAYERS || counted > MAX_PLAYERS) {
    error(
      `${script.name} needs ${MIN_PLAYERS}–${MAX_PLAYERS} players, not counting Travellers. There are ${counted}.`,
    );
  }
  if (travellers.length > MAX_TRAVELLERS) {
    issues.push({
      severity: 'warning',
      section: 'grimoire',
      message: `${travellers.length} Travellers: the rules suggest at most ${MAX_TRAVELLERS}.`,
    });
  }

  for (const p of players) {
    const def = characterOf(p);
    if (!p.characterId) continue;
    if (!def) {
      error(`${label(p.id)} has an unknown character "${p.characterId}".`, [p.id]);
    } else if (def.team === 'fabled' || def.team === 'loric') {
      error(`${def.name} is a Storyteller character and can't be given to a player.`, [p.id]);
    } else if (def.team !== 'traveller' && !script.characterIds.includes(def.id)) {
      error(`${label(p.id)} is the ${def.name}, which isn't on ${script.name}.`, [p.id]);
    } else if (def.team === 'traveller' && !p.travellerAlignment) {
      error(`${label(p.id)} is a Traveller: choose whether they're good or evil.`, [p.id]);
    }
  }

  const byCharacter = Map.groupBy(
    players.filter((p) => p.characterId),
    (p) => p.characterId!,
  );
  for (const [id, group] of byCharacter) {
    if (group.length > 1 && !canCopy(id, ctx.state.storytellerCharacters)) {
      error(
        `${findCharacter(id)?.name ?? id} is given to ${group.length} players: ${group.map((p) => label(p.id)).join(', ')}.`,
        group.map((p) => p.id),
      );
    }
  }

  // Character counts only make sense once everyone has a character and the count is legal.
  // With a bag, the bag check covers them.
  const complete =
    unassigned.length === 0 && !ctx.state.seats.includes(null) && ctx.state.bag === null;
  if (complete && counted >= MIN_PLAYERS && counted <= MAX_PLAYERS) {
    const inPlay = players.flatMap((p) => (p.characterId ? [p.characterId] : []));
    const missing = copyIssue(inPlay, ctx.state.storytellerCharacters);
    if (missing) error(missing);
    const legal = legalTeamCounts(counted, inPlay, ctx.state.storytellerCharacters, ctx.script);
    const expected = legal[0];
    if (!expected) {
      error(splitProblem(inPlay, ctx.state.storytellerCharacters));
      return issues;
    }
    const actual = countTeams(players.filter((p) => !isTraveller(p)));
    const mismatches = (Object.keys(expected) as Array<keyof TeamCounts>).filter(
      (team) => expected[team] !== actual[team],
    );
    if (!legal.some((c) => sameCounts(c, actual))) {
      const modifiers = inPlay
        .filter((id) => characterModule(id).setupModifier || characterModule(id).setupChoices)
        .map((id) => getCharacter(id).name);
      error(
        `Character counts don't match ${counted} players${modifiers.length ? ` with ${modifiers.join(', ')}` : ''}: ${mismatches
          .map((team) => `${TEAM_NAMES[team]} ${actual[team]}, should be ${expected[team]}`)
          .join('; ')}.`,
      );
    }
  }
  return issues;
}

function checkBluffs({ state, script, players, label }: SetupContext): SetupIssue[] {
  const issues: SetupIssue[] = [];
  const issue = (severity: SetupIssue['severity'], message: string, playerIds?: string[]) =>
    issues.push({
      severity,
      section: 'bag',
      topic: 'bluffs',
      message,
      ...(playerIds && { playerIds }),
    });

  if (!startingEvilInfo(state)) {
    if (state.bluffs.length > 0) {
      issue(
        'warning',
        hasStorytellerCharacter(state, 'tor')
          ? "With Tor there's no Demon Info, so the bluffs won't be shown."
          : `With fewer than ${EVIL_INFO_MIN_PLAYERS} players there's no Demon Info, so the bluffs won't be shown.`,
      );
    }
    return issues;
  }

  if (state.bluffs.length !== 3) {
    issue(
      'error',
      state.storytellerCharacters.includes('pope')
        ? `Choose 3 different good bluffs, absent or duplicated. ${state.bluffs.length} chosen.`
        : `Choose 3 Demon bluffs (good characters not in play). ${state.bluffs.length} chosen.`,
    );
  }
  if (new Set(state.bluffs).size !== state.bluffs.length) {
    issue('error', 'The same bluff is chosen twice.');
  }
  for (const id of state.bluffs) {
    const def = findCharacter(id);
    if (!def) {
      issue('error', `Unknown bluff "${id}".`);
      continue;
    }
    if (def.team !== 'townsfolk' && def.team !== 'outsider') {
      issue('error', `${def.name} can't be a bluff: bluffs must be good characters.`);
    } else if (!script.characterIds.includes(id)) {
      issue('error', `${def.name} isn't on ${script.name}, so it can't be a bluff.`);
    }
    const holder = players.find((p) => p.characterId === id);
    if (
      holder &&
      !popeBluff(
        players.flatMap((p) => p.characterId ?? []),
        id,
        state.storytellerCharacters,
      )
    ) {
      issue('error', `${def.name} is in play (${label(holder.id)}), so it can't be a bluff.`, [
        holder.id,
      ]);
    }
    const drunk = players.find((p) => p.characterId === 'drunk' && p.believedCharacterId === id);
    if (drunk) {
      issue(
        'warning',
        `The Drunk, ${label(drunk.id)}, thinks they're the ${def.name}. Bluffing it will clash with their claim.`,
        [drunk.id],
      );
    }
  }
  return issues;
}

const TEAM_NAMES: Record<keyof TeamCounts, string> = {
  townsfolk: 'Townsfolk',
  outsider: 'Outsiders',
  minion: 'Minions',
  demon: 'Demons',
};
