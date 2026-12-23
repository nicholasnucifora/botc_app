import { findCharacter, getCharacter } from '../../../data/characters';
import type { Team } from '../../../data/schema';
import { infoKey, type GameState, type PlayerState, type StartingInfo } from '../../model/state';
import type { CharacterId } from '../../model/types';
import { isTraveller, seatedPlayers } from '../../selectors/players';
import { registersAsTeam } from '../../selectors/registration';
import { abilityWorks, abilityStatus, failedGain, vortoxAffects } from '../../selectors/status';
import type { SetupContext, SetupIssue } from '../../setup/issues';

/**
 * Shared rules for the "you start knowing that 1 of 2 players is a particular X" characters:
 * Washerwoman (Townsfolk), Librarian (Outsider, or zero), Investigator (Minion).
 */
export interface OneOfTwoRules {
  holderId: CharacterId;
  /** The character type the info is about. */
  team: Extract<Team, 'townsfolk' | 'outsider' | 'minion'>;
  /** Librarian only: may learn "0" when no characters of that type are in play. */
  allowsZero: boolean;
}

/**
 * Where a player's info for this character is kept: under the character, or their own if they
 * gained its ability (an Apprentice), so it's never mixed up with the real one's.
 */
export function infoKeyFor(player: PlayerState, holderId: CharacterId): string {
  return infoKey(
    holderId,
    player.newRole || player.popeCopy || player.gainedAbility === holderId ? player.id : null,
  );
}

/**
 * Everyone who gets this info: whoever thinks they're the character (the Drunk might), and anyone
 * who gained its ability (an Apprentice), each with their own.
 */
export function oneOfTwoHolders(
  players: readonly PlayerState[],
  holderId: CharacterId,
): PlayerState[] {
  return players.filter((p) => p.believedCharacterId === holderId || p.gainedAbility === holderId);
}

const TEAM_WORDS: Record<OneOfTwoRules['team'], { one: string; many: string }> = {
  townsfolk: { one: 'a Townsfolk', many: 'Townsfolk' },
  outsider: { one: 'an Outsider', many: 'Outsiders' },
  minion: { one: 'a Minion', many: 'Minions' },
};

/**
 * Whether the info is fully chosen: a character and 2 players, or "0" (Librarian). Until then
 * nothing is checked, so the character and players can be picked in either order.
 */
export function oneOfTwoComplete(info: StartingInfo | undefined, rules: OneOfTwoRules): boolean {
  if (!info) return false;
  if (info.shownCharacterId === null) return rules.allowsZero && info.playerIds.length === 0;
  return info.playerIds.length === 2;
}

export function validateOneOfTwo(ctx: SetupContext, rules: OneOfTwoRules): SetupIssue[] {
  return oneOfTwoHolders(ctx.players, rules.holderId).flatMap((holder) =>
    validateHolder(ctx, rules, holder),
  );
}

/** One holder's info. Its issues' topic is where the info is kept (`infoKeyFor`). */
function validateHolder(
  ctx: SetupContext,
  rules: OneOfTwoRules,
  holder: PlayerState,
): SetupIssue[] {
  const holderName = getCharacter(rules.holderId).name;
  const key = infoKeyFor(holder, rules.holderId);
  const info = ctx.state.startingInfo[key];
  const issue = (severity: SetupIssue['severity'], message: string, playerIds?: string[]) => ({
    severity,
    section: 'prep' as const,
    topic: key,
    message,
    ...(playerIds && { playerIds }),
  });

  // Chosen at their night step; nothing to check until it's complete.
  if (!info || !oneOfTwoComplete(info, rules)) return [];

  const issues: SetupIssue[] = [];
  // Drunk or poisoned (poisoning happens on night 1, after setup): any info is the ST's call.
  const trueOnly = abilityStatus(ctx.state, holder.id).soberAndHealthy;
  const sober = abilityWorks(ctx.state, holder.id) && !failedGain(ctx.state, holder.id);
  const shown = info.shownCharacterId ? findCharacter(info.shownCharacterId) : undefined;

  // Complete info is "0" (Librarian: nothing more to check here) or a character and 2 players.
  if (info.shownCharacterId !== null) {
    if (!shown || shown.team !== rules.team) {
      issues.push(
        issue('error', `${holderName}: the character shown must be ${TEAM_WORDS[rules.team].one}.`),
      );
    } else if (!ctx.script.characterIds.includes(shown.id)) {
      issues.push(issue('error', `${holderName}: ${shown.name} isn't on this script.`));
    }
    const distinct = new Set(info.playerIds);
    if (info.playerIds.length !== 2 || distinct.size !== 2) {
      issues.push(issue('error', `${holderName}: choose exactly 2 different players.`));
    }
  }
  if (issues.length > 0) return issues;

  // A public Traveller usually gives the other player away. An Apprentice
  // with a working Spy ability can be a genuine option.
  const traveller = info.playerIds
    .map((id) => ctx.state.players[id])
    .find(
      (p) => p && isTraveller(p) && shown && (trueOnly || ctx.registersAs(p, shown.id) === 'no'),
    );
  if (
    traveller &&
    shown &&
    (trueOnly || (sober && !vortoxAffects(ctx.state, holder) && ctx.fibbinFor !== holder.id))
  ) {
    const other = info.playerIds.find((id) => id !== traveller.id);
    issues.push(
      issue(
        'warning',
        `${ctx.label(traveller.id)} is a Traveller, so they can't be the ${shown.name}: this tells the ${holderName} it's ${other ? ctx.label(other) : 'the other player'}.`,
        [traveller.id],
      ),
    );
  }

  // Compulsory false information takes priority over ordinary impairment.
  if (!trueOnly && (ctx.fibbinFor === holder.id || vortoxAffects(ctx.state, holder))) {
    const trueClue =
      info.shownCharacterId === null
        ? !ctx.players.some((p) => findTeam(p) === rules.team)
        : info.playerIds.some((id) => ctx.state.players[id]?.characterId === info.shownCharacterId);
    if (trueClue)
      issues.push(issue('error', 'This clue is true. Choose a false clue before continuing.'));
    return issues;
  }

  if (!sober && !trueOnly) return issues;
  if (info.shownCharacterId === null) {
    const inPlay = ctx.players.filter((p) => findTeam(p) === rules.team);
    if (
      inPlay.length &&
      !trueOnly &&
      inPlay.every((p) => registersAsTeam(p, 'minion', ctx.state) === 'maybe')
    ) {
      issues.push(
        issue(
          'warning',
          `Zero is possible if you count ${inPlay.map((p) => ctx.label(p.id)).join(' and ')} as evil for this clue. Your call.`,
          inPlay.map((p) => p.id),
        ),
      );
    } else if (inPlay.length > 0) {
      issues.push(
        issue(
          'error',
          `There are ${TEAM_WORDS[rules.team].many} in play (e.g. ${ctx.label(inPlay[0]!.id)}), so a sober ${holderName} can't be told 0.`,
        ),
      );
    }
    return issues;
  }

  const players = info.playerIds.map((id) => ctx.state.players[id]!);
  const registrations = players.map((p) => ctx.registersAs(p, shown!.id));
  const names = info.playerIds.map(ctx.label);
  if (!registrations.includes('yes')) {
    const maybe = players.find((_, i) => registrations[i] === 'maybe');
    if (maybe && !trueOnly) {
      issues.push(
        issue(
          'warning',
          `Neither ${names.join(' nor ')} is really the ${shown!.name}, but ${ctx.label(maybe.id)} (${getCharacter(maybe.characterId!).name}) might register as one. Your call.`,
          info.playerIds,
        ),
      );
    } else {
      issues.push(
        issue('error', `Neither ${names.join(' nor ')} is the ${shown!.name}.`, info.playerIds),
      );
    }
  }
  if (info.playerIds.includes(holder.id)) {
    issues.push(
      issue('warning', `${holderName} info points at the ${holderName} themself.`, [holder.id]),
    );
  }
  return issues;
}

function findTeam(player: PlayerState): Team | undefined {
  return player.characterId ? findCharacter(player.characterId)?.team : undefined;
}

/**
 * A random piece of true info for a sober, healthy holder (whoever thinks they're the character,
 * unless another is given): a player of the right type plus a random other player. Returns null
 * if there's no holder or they're the Drunk (whose info is entirely the Storyteller's call, so
 * the app never makes it up).
 */
export function suggestOneOfTwo(
  state: GameState,
  rules: OneOfTwoRules,
  holder = seatedPlayers(state).find((p) => p.believedCharacterId === rules.holderId),
  random: () => number = Math.random,
): StartingInfo | null {
  const players = seatedPlayers(state);
  if (
    !holder ||
    (!abilityStatus(state, holder.id).soberAndHealthy &&
      (!abilityWorks(state, holder.id) || failedGain(state, holder.id))) ||
    vortoxAffects(state, holder)
  )
    return null;

  const others = players.filter((p) => p.id !== holder.id);
  const candidates = others.filter((p) => findTeam(p) === rules.team);
  if (candidates.length === 0) {
    return rules.allowsZero ? { shownCharacterId: null, playerIds: [] } : null;
  }
  const right = pick(candidates, random);
  const decoys = others.filter(
    (p) => p.id !== right.id && !isTraveller(p) && p.characterId !== right.characterId,
  );
  if (!decoys.length) return null;
  const wrong = pick(decoys, random);
  const pair = random() < 0.5 ? [right.id, wrong.id] : [wrong.id, right.id];
  return { shownCharacterId: right.characterId, playerIds: pair };
}

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length)]!;
}
