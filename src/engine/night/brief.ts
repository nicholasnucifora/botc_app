import { findCharacter, getCharacter } from '../../data/characters';
import { infoKeyFor } from '../characters/tb/oneOfTwo';
import { toymakerIntro, toymakerStatus } from '../characters/storyteller/toymaker';
import { hasStorytellerCharacter, hiddenIdentities } from '../selectors/storyteller';
import type { GameState, PlayerState } from '../model/state';
import type { CharacterId } from '../model/types';
import { dawnChanges } from '../selectors/life';
import {
  actsAs,
  alignmentOf,
  roleChangeAlignment,
  lunaticDemon,
  characterOf,
  playerLabel,
  seatedPlayers,
} from '../selectors/players';
import {
  pukkaDeathClue,
  abilityStatus,
  failedGain,
  abilityWorks,
  vortoxAffects,
} from '../selectors/status';
import { noteText, playerMark, playersIn, playerWithRoleMark } from '../day/note';
import type { Answer, Highlight, NightBehaviour, NightContext, Notice } from './behaviour';
import { evilTeam, regained, stepBehaviour, workingLunatics, type NightStep } from './plan';

export function nightContext(
  state: GameState,
  night: number,
  actor: PlayerState,
  newId: () => string,
  step?: NightStep,
): NightContext {
  // Each Twin picks a Knave separately. Both clues come from the Evil Twin's ability.
  const source = step?.twinSourceId ? state.players[step.twinSourceId] : actor;
  return {
    state,
    night,
    actor,
    ...informationStatus(state, source ?? actor),
    label: (id) => playerLabel(state, id),
    labelWithRole: (id) => {
      const player = state.players[id];
      const role = player?.characterId ? findCharacter(player.characterId)?.name : undefined;
      return role ? `${playerLabel(state, id)}, the ${role}` : playerLabel(state, id);
    },
    newId,
  };
}

/** The same information exceptions apply to daytime visits and night clues. */
export function informationStatus(state: GameState, actor: PlayerState) {
  const status = abilityStatus(state, actor.id);
  return {
    // A Philosopher who chose while drunk or poisoned only thinks they gained an ability.
    sober:
      abilityWorks(state, actor.id) &&
      !failedGain(state, actor.id) &&
      !pukkaDeathClue(state, actor),
    trueInfo: status.soberAndHealthy,
    falseInfo: vortoxAffects(state, actor),
  };
}

/**
 * Drunk/poisoned warnings for a player, shown before they're woken (and the Vortox, if they're
 * about to get info).
 */
export function statusNotices(
  state: GameState,
  player: PlayerState,
  info = true,
  choosingAgain = false,
): Notice[] {
  const status = abilityStatus(state, player.id);
  const notices: Notice[] = [];
  const mustLie = info && vortoxAffects(state, player);
  const advice = mustLie ? '' : ' Any information is your call.';
  if (!choosingAgain && failedGain(state, player.id)) {
    notices.push({
      tone: 'warning',
      text: `${playerMark(player.id)} chose while drunk or poisoned and did not gain this ability. Keep up the appearance of a normal turn.`,
    });
    if (status.soberAndHealthy)
      return [
        ...notices,
        { tone: 'info', text: 'The Barista requires true information for this turn.' },
      ];
  }
  if (status.isTheDrunk && status.soberAndHealthy) {
    return [
      {
        tone: 'warning',
        text: `${playerMark(player.id)} is the Drunk and has no Townsfolk ability. Keep up the usual turn.${info ? ' The Barista requires true information.' : ''}`,
      },
    ];
  }
  if (status.soberAndHealthy) {
    return [
      {
        tone: 'ok',
        text: `${playerMark(player.id)} is sober & healthy (the Barista): their ability works and their info is true, whatever else is on them.`,
      },
    ];
  }
  if (status.isTheDrunk) {
    const believed = player.believedCharacterId && findCharacter(player.believedCharacterId);
    notices.push({
      tone: 'warning',
      text: `${playerMark(player.id)} is the DRUNK${believed ? ` (thinks they're the ${believed.name})` : ''}. Their ability doesn't work.${advice}`,
    });
  } else if (status.drunkBy) {
    const by = status.drunkBy.sourcePlayerId;
    const why =
      status.drunkBy.sourceCharacterId === 'sweetheart'
        ? 'since the Sweetheart died'
        : status.drunkBy.sourceCharacterId === 'philosopher'
          ? `the Philosopher${by ? ` (${playerMark(by)})` : ''} took their ability`
          : `by ${by ? `${playerMark(by)}, the ` : 'the '}${getCharacter(status.drunkBy.sourceCharacterId).name}`;
    notices.push({
      tone: 'warning',
      text: `${playerMark(player.id)} is DRUNK (${why}). Their ability doesn't work.${advice}`,
    });
  }
  if (info && pukkaDeathClue(state, player)) {
    notices.push({
      tone: 'warning',
      text: `${playerMark(player.id)} was poisoned by the Pukka when they died.${mustLie ? '' : ' You may give true or false information for this clue.'}`,
    });
  } else if (status.poisonedBy) {
    const by = status.poisonedBy.sourcePlayerId;
    const source = getCharacter(status.poisonedBy.sourceCharacterId).name;
    notices.push({
      tone: 'warning',
      text: `${playerMark(player.id)} is POISONED (by ${by ? `${playerMark(by)}, the ` : 'the '}${source}). Their ability doesn't work.${advice}`,
    });
  }
  if (mustLie) {
    notices.push({
      tone: 'warning',
      text: 'The Vortox is in play: any info they get must be false (even if drunk or poisoned).',
    });
  }
  if (notices.length === 0)
    notices.push({ tone: 'ok', text: `${playerMark(player.id)} is sober and healthy.` });
  return notices;
}

/** Everything the Storyteller should know before running a step. */
/** Only the real recipient's merged visit carries these private clues. */
export function lunaticMessages(step: NightStep, label: (id: string) => string): string[] {
  if (step.characterId === 'lunatic') return []; // Standalone messages already have their own text.
  return (step.lunaticInfo ?? []).map(({ playerId, picks }) =>
    picks
      ? `${label(playerId)} (Lunatic) chose ${picks.length ? picks.map(label).join(' then ') : 'no-one'}.`
      : `${label(playerId)} is the Lunatic.`,
  );
}

/**
 * The Storyteller's notes before a step. Players come out as their photo and name (no seat
 * numbers), and a character's icon where it matters (the Recluse): see `Notice.parts`.
 */
export function stepNotices(
  state: GameState,
  step: NightStep,
  night: number,
  newId: () => string,
): Notice[] {
  const messages = lunaticMessages(step, playerMark);
  const notes = notesFor(state, step, night, newId);
  if (messages.length)
    notes.push({ tone: 'info', text: messages.join(' ') + ' Show this on the same visit.' });
  return notes.map((notice) => {
    const parts = playersIn(notice.text, state);
    return { ...notice, parts, text: noteText(parts, state) };
  });
}

function notesFor(state: GameState, step: NightStep, night: number, newId: () => string): Notice[] {
  const label = playerMark;
  switch (step.kind) {
    case 'dusk':
      // Drunk and poisoned players are flagged at their own step, not all at once here.
      return [{ tone: 'info', text: 'Everyone closes their eyes.' }];
    case 'minioninfo':
      return [
        {
          tone: 'info',
          text:
            'Show them the Demon and any other Minions. Put them to sleep before the Demon gets their bluffs.' +
            (step.actorIds.some((id) => state.players[id]?.characterId === 'godfather')
              ? ' The Godfather wakes again later for Outsiders, after any drunkenness takes effect.'
              : ''),
        },
      ];
    case 'demoninfo':
      return [
        {
          tone: 'info',
          text: demonConfirmation(state, step)
            ? 'Confirm the Demon’s character and point out each Lunatic. Show the Minions and three bluffs in the same wake.'
            : 'Show the Demon their Minions and three bluffs. These are characters they can pretend to be.',
        },
      ];
    case 'travellerinfo':
      // The private wake list carries the instruction, once, above the grimoire.
      return [];
    case 'youare': {
      const actor = state.players[step.actorIds[0]!]!;
      const change = state.characterChanges.findLast((c) => c.playerId === actor.id);
      const name = getCharacter(step.characterId!).name;
      if (actor.gainedAbility === 'lunatic' && lunaticDemon(actor) === step.characterId)
        return [
          {
            tone: 'warning',
            text: `${label(actor.id)} chose the Lunatic ability. Show only the ${name} token and thumbs down (evil). Their actual team is ${alignmentOf(actor)}.`,
          },
        ];
      const cause = change && findCharacter(change.cause);
      // The Demon who swapped with a Philosopher or Apprentice has the Snake Charmer's ability.
      const gained = actor.gainedAbility && getCharacter(actor.gainedAbility).name;
      const how =
        change?.cause === 'scarletwoman'
          ? actor.newRole?.source === 'scarletwoman'
            ? 'the Scarlet Woman, became a second Zombuul when the first appeared to die'
            : `the Scarlet Woman, became the ${name} when the Demon died`
          : change?.cause === 'snakecharmer' && findCharacter(step.characterId!)?.team !== 'demon'
            ? `was the Demon, chosen by the Snake Charmer: they swapped, so now they are the ${name}${gained ? ` with the ${gained}'s ability` : ''} (and poisoned)`
            : change?.cause === 'fanggu'
              ? 'was attacked by the Fang Gu as an Outsider, so now they are the Fang Gu'
              : cause && change.cause !== step.characterId
                ? `became the ${name} (the ${cause.name}'s ability)`
                : `became the ${name}`;
      const alignment = roleChangeAlignment(actor);
      return [
        {
          tone: 'warning',
          text:
            actor.characterId === 'lunatic'
              ? `${label(actor.id)} is the Lunatic and believes they are the ${name}. Their real team is ${alignmentOf(actor)}.`
              : actor.characterId === 'drunk'
                ? `${label(actor.id)} is the Drunk and believes they are the ${name}. Show only the Townsfolk token.`
                : `${label(actor.id)}, ${how}.`,
        },
        ...(hasStorytellerCharacter(state, 'toymaker') && characterOf(actor)?.team === 'demon'
          ? [
              {
                tone: 'info' as const,
                text: `Toymaker · ${toymakerStatus(state)} Keep this private.`,
              },
            ]
          : []),
        {
          tone: 'info',
          text: `Wake them: show "You are", the ${name} token${gained ? `, then the ${gained} token (its ability)` : ''}, then thumbs ${alignment === 'evil' ? 'down (evil)' : 'up (good)'}.`,
        },
      ];
    }
    case 'told': {
      const actor = state.players[step.actorIds[0]!]!;
      if (step.newTeam)
        return [
          {
            tone: 'info',
            text: `Wake ${label(actor.id)} alone. Show only their new team, ${step.newTeam} (thumbs ${step.newTeam === 'good' ? 'up' : 'down'}). Then put them back to sleep.`,
          },
        ];
      if (step.tor)
        return [
          {
            tone: 'info',
            text: `Wake only ${label(actor.id)}. Show their true character and team, even if drunk or poisoned. Put them back to sleep.`,
          },
        ];
      if (step.otherTwin)
        return [
          {
            tone: 'info',
            text: `Wake only ${label(actor.id)}. Show the other Twin’s name and character, then put this player back to sleep.`,
          },
        ];
      if (step.storm)
        return [
          {
            tone: 'info',
            text: `Wake only ${label(actor.id)}. Show the card, then put them back to sleep before continuing.`,
          },
        ];
      if (step.duchess) {
        const { number, incorrect } = step.duchess;
        return [
          {
            tone: incorrect ? 'warning' : 'info',
            text: `Wake only ${label(actor.id)}. Show the Duchess token and ${number}.${incorrect ? ' This is the false number.' : ''} Put them back to sleep.`,
          },
        ];
      }
      const source = getCharacter(step.characterId!).name;
      const shown = step.shownCharacterId ? getCharacter(step.shownCharacterId).name : null;
      if (step.newLunaticId)
        return [
          {
            tone: 'info',
            text: `Wake only ${label(actor.id)}. Show that ${label(step.newLunaticId)} is the Lunatic. Keep their Demon token and team private.`,
          },
        ];
      if (step.id === 'meet-lunatic')
        return [
          {
            tone: 'info',
            text: demonConfirmation(state, step)
              ? `Confirm ${label(actor.id)}’s Demon character. ${step.message} Keep the Minion and bluffs hidden in this small game.`
              : `Show ${label(actor.id)} the Lunatic. ${step.message} Keep their own character, the Minion and bluffs hidden.`,
          },
        ];
      if (step.characterId === 'lunatic') {
        return [
          {
            tone: 'info',
            text: `Wake only ${label(actor.id)}. ${step.message}`,
          },
        ];
      }
      if (step.characterId === 'exorcist' && step.chosenBy)
        return [
          {
            tone: 'info',
            text: `Wake ${label(actor.id)}. Show the Exorcist token and point to ${label(step.chosenBy)}. Skip the Demon’s attack tonight.`,
          },
        ];
      if (step.characterId === 'apprentice') {
        return [
          {
            tone: 'info',
            text: `Wake ${label(actor.id)}: show "You are" and the ${shown} token. They have its ability.`,
          },
        ];
      }
      const notices: Notice[] = [
        {
          tone: 'info',
          text: `Wake ${label(actor.id)}: show "This character selected you" and the ${source} token${shown ? `, then the ${shown} token` : ''}.`,
        },
      ];
      const chooser = step.chosenBy
        ? state.players[step.chosenBy]
        : seatedPlayers(state).find((p) => p.characterId === step.characterId);
      if (chooser && !abilityWorks(state, chooser.id)) {
        notices.push({
          tone: 'warning',
          text: `${label(chooser.id)} used the ${source} ability while drunk or poisoned. It has no effect. You can still tell the chosen player or skip this step.`,
        });
      }
      return notices;
    }
    case 'storyteller': {
      if (step.characterId === 'toymaker')
        return [
          { tone: 'info', text: toymakerIntro(state, night) },
          {
            tone: 'warning',
            text:
              night === 1
                ? 'The Demon can shake their head or choose no attack on the phone. They must pass at least once this game.'
                : 'If an attack could end the game before the Demon passes, leave them asleep. Check again at their turn.',
          },
        ];
      if (step.characterId === 'duchess' || step.characterId === 'stormcatcher') return [];
      if (step.characterId === 'angel') return [];
      const def = getCharacter(step.characterId!);
      return [
        {
          tone: 'info',
          text: `${def.name} (${def.team === 'loric' ? 'Loric' : 'Fabled'}) has a step now. Its reminder is below.`,
        },
      ];
    }
    case 'dawn': {
      const { died, back, travellers, hadDeaths } = dawnChanges(state, night);
      const notices: Notice[] = [];
      const ordinary = died.filter((id) => !travellers.has(id));
      if (ordinary.length) {
        notices.push({
          tone: 'warning',
          text: `Announce: ${listNames(ordinary.map(playerMark))} died tonight. (Don't say how.)`,
        });
      } else if (!travellers.size) {
        notices.push({
          tone: 'ok',
          text: hadDeaths ? 'No new deaths to announce.' : 'Nobody died tonight.',
        });
      }
      for (const [id, characterId] of travellers) {
        const role = getCharacter(characterId);
        const name = playerMark(id);
        const secret = hasStorytellerCharacter(state, 'tor');
        const token = secret ? 'a Traveller' : 'the ' + role.name;
        const intro = died.includes(id)
          ? `${name} came back as ${token} and died again tonight.`
          : `${name} came back as ${token}.`;
        notices.push({
          tone: 'warning',
          text: `Hindu · ${intro} ${secret ? 'Keep their character secret.' : role.ability}`,
        });
      }
      if (back.length > 0) {
        notices.push({
          tone: 'warning',
          text: `Announce: ${listNames(back.map(playerMark))} ${back.length === 1 ? 'is' : 'are'} alive again. (Don't say why.)`,
        });
      }
      for (const id of ordinary) {
        const player = state.players[id]!;
        if (!player.alive && actsAs(player) === 'moonchild')
          notices.push({
            tone: 'info',
            text: `Private · ${playerMark(id)} is the Moonchild. After the announcement, record their public choice in the day grimoire. Remind them privately if needed.`,
          });
      }
      notices.push({ tone: 'info', text: `Night ${night} is over. Wake everyone.` });
      return notices;
    }
    case 'character': {
      const actor = state.players[step.actorIds[0]!]!;
      // Notes name players by mark: the app draws their photo (and the odd role icon).
      if (step.asleep || step.id.startsWith('choose-barber')) return [];
      if (step.characterId === 'barber')
        return [
          {
            tone: 'info',
            text: `Wake ${label(actor.id)} alone. The Barber’s swap is optional and preserves both players’ teams.`,
          },
        ];
      const ctx = {
        ...nightContext(state, night, actor, newId),
        label: playerMark,
        labelWithRole: playerWithRoleMark,
      };
      const behaviour = stepBehaviour(step, night);
      const info =
        behaviour?.kind === 'choose'
          ? behaviour.givesInfo === true
          : behaviour !== undefined && !['grimoire', 'decide', 'gain'].includes(behaviour.kind);
      // The Lunatic still makes pretend choices. Their own notice covers what the Demon learns.
      const status =
        actor.characterId === 'lunatic' ||
        (behaviour?.kind === 'decide' && behaviour.sequential && ctx.sober)
          ? []
          : statusNotices(state, actor, info, step.characterId === 'philosopher');
      const again: Notice[] = [];
      if (!actor.alive && regained(state, actor.id)) {
        again.push({
          tone: 'warning',
          text: `${label(actor.id)} is dead, but the Bone Collector gave them their ability back until dusk${step.first ? ': they learn what they started knowing, again' : ''}.`,
        });
      }
      if (step.characterId === 'philosopher' && actor.gainedBy === 'philosopher') {
        again.push({
          tone: 'info',
          text: 'They may keep their ability, choose it afresh or replace it. A fresh choice ends the old effect, including any drunkenness it caused.',
        });
      }
      if (step.twice) {
        again.push({
          tone: 'warning',
          text: `The Barista made ${label(actor.id)}'s ability work twice: wake them again, for their second go.`,
        });
      }
      return [
        ...(step.toymaker
          ? [
              {
                tone: 'info' as const,
                text: step.toymaker.pretend
                  ? 'Toymaker · The Lunatic can pretend to pass. The real Demon’s record stays private.'
                  : `Toymaker · ${toymakerStatus(state)}${step.toymaker.mayPass ? ' They can choose no attack or shake their head.' : ''}`,
              },
            ]
          : []),
        ...again,
        ...status,
        ...registrationNotices(ctx, behaviour),
        ...(behaviour?.notices?.(ctx) ?? []),
      ];
    }
  }
}

/**
 * Where a Spy or Recluse (or similar) might register differently and change the answer: a
 * warning at the top of the brief, so it can't be missed. Your call each time.
 */
function registrationNotices(ctx: NightContext, behaviour: NightBehaviour | undefined): Notice[] {
  const say = <T>(answer: Answer<T>, format: (value: T) => string): Notice[] =>
    answer.truth === null
      ? []
      : answer.options.map((o) => ({
          tone: 'warning' as const,
          text: `Your call: ${o.reason.charAt(0).toLowerCase()}${o.reason.slice(1)}, the answer is ${format(o.value)} instead of ${format(answer.truth!)}.`,
        }));
  switch (behaviour?.kind) {
    case 'number':
      return say(behaviour.answer(ctx), String);
    case 'yesno':
      return say(behaviour.answer(ctx), (v) => (v ? 'yes' : 'no'));
    case 'character':
      return say(behaviour.answer(ctx), (id) => `the ${getCharacter(id).name}`);
    default:
      return [];
  }
}

/**
 * Players to point out on the grimoire before a step (the woken players are marked separately),
 * e.g. the Empath's neighbours, or the Demon and red herring for the Fortune Teller.
 */
export function stepHighlights(
  state: GameState,
  step: NightStep,
  night: number,
  newId: () => string,
): Highlight[] {
  const team = evilTeam(state);
  const demon = (p: PlayerState): Highlight => ({ playerId: p.id, tone: 'demon', label: 'Demon' });
  const minion = (p: PlayerState): Highlight => ({ playerId: p.id, tone: 'evil', label: 'Minion' });
  if (step.storm)
    return step.storm.holderIds.map((playerId) => ({
      playerId,
      label: 'Stormcaught',
      tone: 'protected',
    }));
  switch (step.kind) {
    case 'minioninfo':
    case 'travellerinfo':
      return team.demon ? [demon(team.demon)] : [];
    case 'demoninfo':
      return team.minions.map(minion);
    case 'character': {
      const behaviour = stepBehaviour(step, night);
      const actor = state.players[step.actorIds[0]!]!;
      if (behaviour?.kind === 'oneOfTwo') {
        const info = state.startingInfo[infoKeyFor(actor, behaviour.rules.holderId)];
        return (info?.playerIds ?? []).map((id) => ({
          playerId: id,
          tone: 'info',
          label: 'Their info points here',
        }));
      }
      return behaviour?.highlights?.(nightContext(state, night, actor, newId)) ?? [];
    }
    default:
      return [];
  }
}

/** "Ann", "Ann and Ben", "Ann, Ben and Cat". */
function listNames(names: readonly string[]): string {
  return names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Only the real Demon's introduction to a working Lunatic confirms their own role. */
export function demonConfirmation(state: GameState, step: NightStep) {
  if (step.kind !== 'demoninfo' && step.id !== 'meet-lunatic') return;
  if (hiddenIdentities(state) || !workingLunatics(state).length) return;
  const actor = state.players[step.actorIds[0] ?? ''];
  const role = actor && characterOf(actor);
  return role?.team === 'demon' ? `You are the ${role.name}` : undefined;
}

/** The info shown to evil players on the first night. */
export interface EvilInfoCard {
  /** "This is the Demon" (Minion and Traveller info). */
  demon?: PlayerState;
  /** "This player is the Lunatic" (Demon info). */
  lunatics?: PlayerState[];
  /** Minions shown (to the Demon, or to each other). */
  minions: PlayerState[];
  /** The Demon's bluffs. Only with the Pope may a bluff be in play. */
  bluffs: CharacterId[];
  pope?: boolean;
}

export function evilInfoCard(state: GameState, step: NightStep): EvilInfoCard {
  const team = evilTeam(state);
  switch (step.kind) {
    case 'minioninfo':
      // Minions see each other; a lone Minion doesn't need to be shown themself.
      return {
        ...(team.demon && { demon: team.demon }),
        minions: team.minions.length > 1 ? team.minions : [],
        bluffs: [],
      };
    case 'demoninfo': {
      const lunatics = workingLunatics(state);
      return {
        minions: team.minions,
        bluffs: state.bluffs,
        ...(state.storytellerCharacters.includes('pope') && { pope: true }),
        ...(lunatics.length > 0 && { lunatics }),
      };
    }
    case 'travellerinfo':
      return { ...(team.demon && { demon: team.demon }), minions: [], bluffs: [] };
    default:
      throw new Error(`${step.kind} has no evil info`);
  }
}

/** The official reminder text for a character step (used for characters without dedicated support). */
export function officialReminder(step: NightStep, night: number): string | undefined {
  const def = step.characterId ? findCharacter(step.characterId) : undefined;
  if (night === 1) return def?.firstNightReminder;
  // Someone's first night with an ability they gained later (an Apprentice who joined) is like
  // night 1 for it, where that's different (what they start knowing).
  return (step.first && def?.firstNightReminder) || def?.otherNightReminder;
}

/** Who's awake for a step, for display. */
export function stepActors(state: GameState, step: NightStep): PlayerState[] {
  return step.actorIds.map((id) => state.players[id]!).filter(Boolean);
}
