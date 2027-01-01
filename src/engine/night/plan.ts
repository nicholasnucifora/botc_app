import { chooseDisguise, disguise } from './disguise';
import { chooseBarberDemon } from '../characters/snv/outsiders';
import { replaceTwin, twinMeeting, twinSuffix } from '../characters/snv/twins';
import { stormCard } from '../characters/storyteller/stormCatcher';
import { findCharacter, getCharacter } from '../../data/characters';
import { characterModule, nightBehaviour, startsWithVisit } from '../characters/registry';
import type { Script } from '../../data/scripts';
import type { TorDeath } from '../characters/storyteller/tor';
import type { GameState, PlayerState } from '../model/state';
import type { Alignment, CharacterId, PlayerId } from '../model/types';
import { deathsDuring, samePhase } from '../selectors/life';
import {
  actsAs,
  alignmentOf,
  characterOf,
  firstNightWith,
  isStepOf,
  isTraveller,
  lunaticDemon,
  playerLabel,
  seatedPlayers,
  stepCharacterId,
  stepIdOf,
  stepActor,
  TWICE,
} from '../selectors/players';
import {
  abilityOf,
  abilityWorks,
  failedGain,
  actsTwice,
  hasAbility,
  isActsTwice,
  remindersOn,
} from '../selectors/status';
import { hiddenIdentities, startingEvilInfo } from '../selectors/storyteller';
import { duchessChoices, duchessDeliveries } from '../characters/storyteller/duchess';
import { toymakerPass, withToymaker, type ToymakerTurn } from '../characters/storyteller/toymaker';
import type { NightBehaviour } from './behaviour';
import { masterNightOrder, type NightKind } from './nightOrder';

export type NightStepKind =
  | 'dusk'
  | 'minioninfo'
  | 'demoninfo'
  | 'travellerinfo'
  | 'character'
  | 'youare'
  /**
   * A player is woken because another character chose them, and told what it means: the
   * Cerenovus's madness, the Barista's gift.
   */
  | 'told'
  /** A Fabled or Loric's slot: the Storyteller does it, nobody is woken by the app. */
  | 'storyteller'
  | 'dawn';

export interface NightStep {
  /** Unique within the night: the character id, or the special step's name. */
  id: string;
  kind: NightStepKind;
  /**
   * For character steps: the character that wakes (the Drunk wakes as their believed one). For
   * "you are" steps: the character they've become. For "told" steps: the character that chose
   * them.
   */
  characterId?: CharacterId;
  /** The players woken for this step. */
  actorIds: PlayerId[];
  /** "Told" steps: the character token shown (the Cerenovus's: who they must be mad about). */
  shownCharacterId?: CharacterId;
  /** Which player to point to, even with several copies of the same character. */
  chosenBy?: PlayerId;
  /** A private introduction when someone becomes a Lunatic mid-game. */
  newLunaticId?: PlayerId;
  /** A missing picks list introduces a Lunatic. An empty one means they passed. */
  lunaticInfo?: { playerId: PlayerId; picks?: PlayerId[] }[];
  /** "Told" steps: what to tell them. */
  message?: string;
  /** Private Goon signal, without the chooser or their action. */
  newTeam?: Alignment;
  /** The only identity reveal under Tor. */
  tor?: TorDeath['tor'];
  /** The other Twin's token is shown separately under Tor. */
  /** Which player's ability provides this private clue, including under Tor. */
  twinSourceId?: PlayerId;
  otherTwin?: { playerId: PlayerId; characterId: CharacterId };
  storm?: NonNullable<ReturnType<typeof stormCard>>;
  /** One private Duchess visit. Never pass the registration or the other numbers to the player. */
  duchess?: { number: number; incorrect: boolean };
  /**
   * A Demon stopped by the Exorcist or Toymaker. Only what happens without them
   * (the Pukka's poisoned player dying…) is run.
   */
  asleep?: boolean;
  toymaker?: ToymakerTurn;
  /**
   * An ability someone gained: the character of whoever has it, the Philosopher or the
   * Apprentice ("Washerwoman (Apprentice)").
   */
  holder?: CharacterId;
  /**
   * It's their first night with the ability, but not the game's (an Apprentice who joined
   * later): it works as it does on the first night (the Godfather learns the Outsiders).
   */
  first?: boolean;
  /** Their second go: the Barista made their ability work twice ("Fortune Teller again"). */
  twice?: boolean;
}

/** A gained ability's step id ends with whoever gained it: "dreamer-philosopher". */
const GAINED = /-(philosopher|apprentice)$/;

export { isStepOf, stepIdOf };

/** Chambermaid counts the person who actually woke, even if their token moves later.
 * Only the Evil Twin wakes for their own ability at a Twin meeting. */
export function wokeForAbility(
  state: GameState,
  step: NightStep,
  night: number,
  skipped = false,
): PlayerId | null {
  if (skipped || step.asleep) return null;
  if (step.otherTwin)
    return step.actorIds[0] === step.twinSourceId ? (step.actorIds[0] ?? null) : null;
  if (step.kind !== 'character' || step.characterId === 'barber') return null;
  const behaviour = stepBehaviour(step, night);
  if (
    !behaviour ||
    behaviour.kind === 'decide' ||
    (behaviour.kind === 'gain' && hiddenIdentities(state))
  )
    return null;
  return step.actorIds[0] ?? null;
}

/** What the step's character does tonight (on someone's first night with it, what it does then). */
export function stepBehaviour(step: NightStep, night: number): NightBehaviour | undefined {
  if (step.characterId && step.id.startsWith('before-turn-'))
    return characterModule(step.characterId).beforeTurn?.behaviour;
  if (step.characterId === 'lunatic' && step.id.endsWith('-attack'))
    return nightBehaviour('lunatic', night, false);
  if (step.id.startsWith('choose-disguise-')) return chooseDisguise;
  if (step.id.startsWith('choose-twin-')) return replaceTwin;
  if (step.id.startsWith('choose-barber')) return chooseBarberDemon;
  const twin = step.otherTwin;
  if (twin) return { kind: 'show', card: () => ({ title: 'The other Twin', people: [twin] }) };
  return step.kind === 'character' && step.characterId
    ? nightBehaviour(step.characterId, night, step.first)
    : undefined;
}

/**
 * Evil Travellers learn who the Demon is. The night sheet has no slot for it, so the app does
 * it straight after the Demon's first-night info.
 */
const TRAVELLER_INFO_AFTER = ['demoninfo', 'minioninfo', 'dusk'];

/**
 * Tonight's steps in the official order: only characters in play, with an ability, and awake
 * tonight. See docs/RULES_TROUBLE_BREWING.md §2 and docs/RULES_SECTS_AND_VIOLETS.md §1.7.
 */
export function buildNightPlan(state: GameState, script: Script, night: number): NightStep[] {
  const kind: NightKind = night === 1 ? 'first' : 'other';
  const order = masterNightOrder(kind, script);
  const firstOrder = masterNightOrder('first', script);
  const players = seatedPlayers(state);
  const done = state.completedSteps.filter((s) => s.night === night);
  const doneOrder = new Map(done.map((s, i) => [s.stepId, i]));
  const immediate = new Set<string>();
  const info = evilTeam(state);
  const tor = hiddenIdentities(state);
  /** Steps with the night-order slot each one goes in. */
  const slotted: Array<{ step: NightStep; slot: string }> = [];
  const add = (step: NightStep, slot = step.id) => {
    if (!slotted.some((s) => s.step.id === step.id)) slotted.push({ step, slot });
  };

  add({ id: 'dusk', kind: 'dusk', actorIds: [] });

  if (night === 1) {
    if (startingEvilInfo(state)) {
      if (info.minions.length > 0) {
        add({ id: 'minioninfo', kind: 'minioninfo', actorIds: info.minions.map((p) => p.id) });
      }
      if (info.demon) add({ id: 'demoninfo', kind: 'demoninfo', actorIds: [info.demon.id] });
    } else if (info.demon) {
      // The Lunatic's own ability still introduces them without the usual evil setup.
      const lunatics = workingLunatics(state);
      if (lunatics.length)
        add(
          {
            id: 'meet-lunatic',
            kind: 'told',
            characterId: 'lunatic',
            actorIds: [info.demon.id],
            lunaticInfo: lunatics.map((p) => ({ playerId: p.id })),
            message: lunatics.map((p) => `${p.name} is the Lunatic.`).join(' '),
          },
          'demoninfo',
        );
    }
  }

  const passed = (id: string, pretend: boolean) =>
    done.some(
      (s) =>
        s.stepId === id &&
        (('toymaker' in s.result && s.result.toymaker) ||
          (pretend &&
            s.result.kind === 'declined' &&
            state.storytellerCharacters.includes('toymaker'))),
    );

  // A Lunatic who drew Pukka also makes a harmless first-night choice.
  // Keep this separate from their made-up introductions, including in small games.
  for (const player of players) {
    if (
      player.alive &&
      lunaticDemon(player) === 'pukka' &&
      !(failedGain(state, player.id) && abilityWorks(state, player.id)) &&
      night === firstNightWith(player)
    ) {
      const base = stepIdOf(player, 'lunatic');
      const attack: NightStep = {
        id: base + '-attack',
        kind: 'character',
        characterId: 'lunatic',
        actorIds: [player.id],
      };
      add(attack, 'pukka');
      if (actsTwice(state, player.id) && !passed(attack.id, true))
        add({ ...attack, id: base + TWICE + '-attack', twice: true }, 'pukka');
    }
  }

  // Each player wakes as the character they believe they are (or the ability they gained): while
  // they have an ability, unless their character says otherwise (e.g. the Ravenkeeper, the night
  // they die). The Lunatic thinks they're the Demon, but wakes at the Lunatic's own time.
  for (const player of players) {
    const wakesAs = actsAs(player);
    if (!wakesAs) continue;
    // A Philosopher with a borrowed ability can be offered a fresh choice.
    // Give that choice before planning the borrowed turn, even for a passive ability.
    if (player.gainedBy === 'philosopher' && hasAbility(state, player.id)) {
      const bonus = remindersOn(state, player.id).some(isActsTwice);
      const restored = !player.alive && regained(state, player.id);
      const fresh = player.gainedNight === night;
      const id = stepIdOf(
        player.characterId === 'apprentice' ? { ...player, gainedAbility: 'philosopher' } : player,
        'philosopher',
      );
      if (
        (!fresh && (bonus || restored)) ||
        (fresh && bonus && !player.replacedAbility && doneOrder.has(id))
      ) {
        const pick = fresh ? id + TWICE : id;
        if (!doneOrder.has(pick)) {
          add(
            {
              id: pick,
              kind: 'character',
              characterId: 'philosopher',
              actorIds: [player.id],
              twice: fresh,
              ...(player.characterId === 'apprentice' && { holder: 'apprentice' }),
            },
            'philosopher',
          );
          continue;
        }
      }
    }
    const module = characterModule(wakesAs);
    const ctx = { state, night, player };
    // A gained ability wakes them just as it would its own character: at its place in the night
    // order. One with none (the Savant's, the Artist's) gives no reason to wake, and one the app
    // doesn't run itself (another script's) still wakes them, with the official reminder.
    const meeting = wakesAs === 'eviltwin' ? twinMeeting(state, player, night) : null;
    if (meeting?.choose) {
      add(
        {
          id: `choose-twin-${meeting.count}${meeting.key}`,
          kind: 'character',
          characterId: wakesAs,
          actorIds: [player.id],
        },
        'dusk',
      );
      continue;
    }
    if (!meeting && (module.wakes ? !module.wakes(ctx) : !hasAbility(state, player.id))) continue;
    const twinKey =
      wakesAs === 'eviltwin' ? (meeting?.key ?? twinSuffix(state, player, night)) : '';
    const meetingSuffix = twinKey + (meeting ? `-meeting-${meeting.count}` : '');
    const actorIds = module.actors?.(ctx) ?? [player.id];
    if (tor && wakesAs === 'eviltwin' && actorIds.length === 2) {
      for (const [i, id] of actorIds.entries()) {
        const other = state.players[actorIds[1 - i]!];
        if (other?.characterId && other.id !== id)
          add(
            {
              id: `tor-twin-${i + 1}${meetingSuffix}`,
              kind: 'told',
              characterId: wakesAs,
              actorIds: [id],
              twinSourceId: player.id,
              otherTwin: { playerId: other.id, characterId: other.characterId },
            },
            meeting
              ? 'dusk'
              : order.includes(wakesAs)
                ? wakesAs
                : (player.newRole?.source ?? 'dusk'),
          );
      }
      continue;
    }
    if (meeting) {
      add(
        {
          id: wakesAs + meetingSuffix,
          kind: 'character',
          characterId: wakesAs,
          actorIds,
          first: true,
        },
        'dusk',
      );
      continue;
    }
    let step: NightStep = {
      id: wakesAs === 'eviltwin' ? wakesAs + twinKey : stepIdOf(player, wakesAs),
      kind: 'character',
      characterId: wakesAs,
      actorIds,
    };
    let slot: string;
    if (player.gainedAbility && player.characterId) {
      // The Philosopher (or Apprentice) wakes when that character would; it may be in play too.
      step = {
        ...step,
        holder: player.characterId,
        ...(night > 1 && night === firstNightWith(player) && { first: true }),
      };
      slot = gainedSlot(order, firstOrder, night, player);
    } else if (
      player.newRole?.night === night &&
      !keptTownsfolk(state, player) &&
      (firstOrder.includes(wakesAs) || order.includes(wakesAs))
    ) {
      const source = player.newRole.source;
      // Only consider steps up to and including the one that caused the change.
      // A Harlot can create two turns before the slot. A self-attack or a later
      // Assassin hit cannot reopen it, even if the new Demon sits first.
      if (source === 'scarletwoman' && player.newRole.copy) {
        const change = state.characterChanges[player.newRole.copy - 1]!;
        if (
          state.completedSteps
            .slice(0, change.afterStep + 1)
            .some(
              (s) =>
                s.night === night &&
                order.indexOf(doneSlot(s.stepId, order) ?? s.stepId) >= order.indexOf(wakesAs),
            )
        )
          continue;
      }
      // A revival gives starting clues again, but cannot replay a recurring turn.
      const revived = source === 'shabaloth' || source === 'professor';
      const startInfo = startsWithVisit(wakesAs, firstOrder, order);
      // A new death can still trigger a wake (e.g. Sage) after that slot.
      if (revived && player.alive && !startInfo && order.indexOf(wakesAs) < order.indexOf(source))
        continue;
      if (startInfo) step = { ...step, first: true };
      // Before the next turn, regardless of where the revived player sits.
      if (revived && startInfo) immediate.add(step.id);
      slot =
        !immediate.has(step.id) && order.indexOf(wakesAs) > order.indexOf(source)
          ? wakesAs
          : source;
      if (!order.includes(slot)) slot = 'dusk';
    } else {
      // Their first night in play, with no slot on tonight's sheet (an Apprentice who joined
      // later): straight after dusk.
      slot = module.wakesOnArrival && !order.includes(wakesAs) ? 'dusk' : wakesAs;
    }
    // Dead, but the Bone Collector gave them their ability back tonight: they wake at their usual
    // time if it's still to come. What they "start knowing" they learn again, straight after.
    if (!player.alive && regained(state, player.id)) {
      // A dead Demon can share a token with the living successor. Use the
      // restored life’s death index, which is stable across seating changes.
      if (findCharacter(wakesAs)?.team === 'demon') {
        const death = state.deaths.findLastIndex((d) => d.playerId === player.id);
        if (death >= 0) step = { ...step, id: step.id + '@b' + death };
      }
      if (!order.includes(slot) && firstOrder.includes(wakesAs)) {
        step = { ...step, first: true };
        slot = 'bonecollector';
      }
      if (order.indexOf(slot) < order.indexOf('bonecollector')) continue;
    }
    // A new Traveller doesn't retroactively take a turn whose night slot has passed.
    // The Apprentice still needs their starting ability as soon as they arrive.
    const arrival = state.characterChanges.findLast(
      (c) =>
        c.cause === 'hindu' &&
        c.playerId === player.id &&
        c.phase.kind === 'night' &&
        c.phase.night === night &&
        findCharacter(c.to)?.team === 'traveller',
    );
    if (
      arrival &&
      !module.wakesOnArrival &&
      state.completedSteps
        .slice(0, arrival.afterStep)
        .some(
          (s) =>
            s.night === night &&
            order.indexOf(doneSlot(s.stepId, order) ?? s.stepId) >= order.indexOf(slot),
        )
    )
      continue;
    if (module.beforeTurn) {
      const id = 'before-turn-' + step.id;
      if (
        doneOrder.has(id) ||
        (!doneOrder.has(step.id) &&
          abilityWorks(state, player.id) &&
          module.beforeTurn.available(ctx))
      ) {
        add({ ...step, id }, slot);
      }
    }
    add(step, slot);
    // A new holder can’t repeat someone else’s completed turn (e.g. a starpass).
    const firstTurn = done[doneOrder.get(step.id) ?? -1];
    const firstActor = firstTurn?.wokePlayerId ?? firstTurn?.action?.actor.id;
    // The Barista made their ability work twice: they wake again straight after. Only from the
    // Barista's slot on (anyone before has had their turn).
    // A Toymaker night off covers both attacks even if a Barista granted a second turn.
    // Double the pretend attack, not the initial set of made-up Minions and bluffs.
    if (
      !(wakesAs === 'lunatic' && night === firstNightWith(player)) &&
      (!firstActor || firstActor === player.id) &&
      !passed(step.id, wakesAs === 'lunatic') &&
      actsTwice(state, player.id) &&
      order.indexOf(slot) > order.indexOf('barista')
    ) {
      add({ ...step, id: `${step.id}${TWICE}`, twice: true }, slot);
    }
  }

  // One optional swap per working Barber death. Never wake two Demons together.
  for (const step of barberSteps(state, night)) add(step, 'barber');

  // Fabled and Loric with a slot in the night order (e.g. the Toymaker, Storm Catcher).
  const lateReveals: NightStep[] = [];
  for (const id of state.storytellerCharacters) {
    if (id === 'tor') {
      for (const [i, death] of deathsDuring(state, { kind: 'night', night }).entries()) {
        if (!death.tor || death.hindu || !state.seating.includes(death.playerId)) continue;
        const visit: NightStep = {
          id: `tor-death-${i + 1}`,
          kind: 'told',
          characterId: id,
          actorIds: [death.playerId],
          tor: death.tor,
        };
        if (order.includes(id)) add(visit, id);
        else lateReveals.push(visit);
      }
      continue;
    }
    if (id === 'toymaker' && night > 1 && (toymakerPass(state)?.night ?? night) < night) continue;
    if (id === 'stormcatcher' && night === 1) {
      const card = stormCard(state);
      // Older games completed the single reminder without recording the named character.
      if (card && !state.completedSteps.some((s) => s.night === 1 && s.stepId === id)) {
        for (const [i, playerId] of state.stormRecipients.entries()) {
          if (!state.seating.includes(playerId)) continue;
          add(
            {
              id: `stormcatcher-visit-${i + 1}`,
              kind: 'told',
              characterId: id,
              actorIds: [playerId],
              storm: card,
            },
            id,
          );
        }
        continue;
      }
    }
    if (id === 'duchess') {
      const prepared = state.completedSteps.find(
        (s) => s.night === night && s.stepId === id,
      )?.result;
      if (prepared?.kind !== 'duchess' && !duchessChoices(state, night)) continue;
      add({ id, kind: 'storyteller', characterId: id, actorIds: [] });
      if (prepared?.kind === 'duchess') {
        for (const visit of duchessDeliveries(prepared)) {
          if (!state.seating.includes(visit.id)) continue;
          add(
            {
              id: visit.stepId,
              kind: 'told',
              characterId: id,
              actorIds: [visit.id],
              duchess: { number: visit.number, incorrect: visit.incorrect },
            },
            id,
          );
        }
      }
      continue;
    }
    add({ id, kind: 'storyteller', characterId: id, actorIds: [] });
  }

  // Became the Demon by day (the Scarlet Woman): told at the slot of the ability that did it.
  const unslotted: NightStep[] = [];
  const changedByDay = state.characterChanges.filter(
    (c) =>
      c.phase.kind === 'day' &&
      c.phase.day === night - 1 &&
      state.players[c.playerId]?.alive &&
      !(c.cause === 'hindu' && findCharacter(c.to)?.team === 'traveller'),
  );
  for (const change of tor ? [] : changedByDay) {
    const step: NightStep = {
      id: order.includes(change.cause) ? change.cause : `youare-${change.playerId}`,
      kind: 'youare',
      characterId: change.to,
      actorIds: [change.playerId],
    };
    if (order.includes(change.cause)) add(step);
    else unslotted.push(step);
  }

  // Steps already done tonight keep their place, even if they wouldn't be run now (the player
  // died, or gained an ability): so the count of steps holds still, and anyone told about one is
  // told straight after it.
  for (const { stepId } of done) {
    const slot = doneSlot(stepId, order);
    if (slot) {
      const characterId = stepCharacterId(stepId);
      add(
        {
          id: stepId,
          kind: 'character',
          characterId,
          actorIds: [],
          ...(stepId.endsWith(TWICE) && { twice: true }),
        },
        slot,
      );
    }
  }
  const rank = (id: string) =>
    doneOrder.get(id) ?? (immediate.has(id) ? done.length : done.length + 1);

  const exorcised = new Set(exorcisms(state, night).map((hit) => hit.demonId));
  const ordered = slotted
    .map((s) => ({ ...s, at: order.indexOf(s.slot) }))
    .filter((s) => s.at >= 0)
    // Steps in the same slot: whichever was done first comes first.
    .sort((a, b) => a.at - b.at || rank(a.step.id) - rank(b.step.id))
    .map(({ step }) => {
      // A private decision is independent of whether this Demon may attack.
      if (step.id.startsWith('before-turn-')) return step;
      if (
        step.kind === 'character' &&
        step.actorIds.some((id) => exorcised.has(id)) &&
        findCharacter(step.characterId!)?.team === 'demon'
      )
        return { ...step, asleep: true };
      return withToymaker(state, step, night);
    });
  // Anything without a slot of its own goes straight after dusk.
  ordered.splice(1, 0, ...unslotted);

  // Changed character tonight (a starpass, the Snake Charmer, the Pit-Hag, the Barber, the Fang
  // Gu): told straight after the step that did it. Anyone chosen by the Cerenovus or the
  // Barista is told too.
  const told = new Set<string>();
  for (const step of toldTonight(state, night)) {
    if (tor && (step.step.kind === 'youare' || step.step.characterId === 'apprentice')) continue;
    let at = step.after.map((id) => ordered.findIndex((s) => s.id === id)).find((i) => i >= 0);
    // After the step that caused it, and after anyone already told about that step.
    if (at === undefined) at = ordered.length - 1;
    while (at + 1 < ordered.length && told.has(ordered[at + 1]!.id)) at++;
    ordered.splice(at + 1, 0, step.step);
    told.add(step.step.id);
  }

  if (!tor && night === 1 && info.evilTravellers.length > 0 && info.demon) {
    const after = TRAVELLER_INFO_AFTER.map((id) => ordered.findIndex((s) => s.id === id)).find(
      (i) => i >= 0,
    )!;
    ordered.splice(after + 1, 0, {
      id: 'travellerinfo',
      kind: 'travellerinfo',
      actorIds: info.evilTravellers.map((p) => p.id),
    });
  }
  ordered.push(...lateReveals, { id: 'dawn', kind: 'dawn', actorIds: [] });
  return ordered;
}

/**
 * Group the sheet's individual notifications into actual phone visits. Rebuild after
 * every turn so an Exorcist can still stop the attack without losing the message.
 * Leave completed individual deliveries in place when resuming an older game.
 */
export function nightVisits(state: GameState, script: Script, night: number): NightStep[] {
  const plan = buildNightPlan(state, script, night);
  if (hiddenIdentities(state) || !plan.some((s) => s.lunaticInfo)) return plan;
  const completed = new Set(
    state.completedSteps.filter((s) => s.night === night).map((s) => s.stepId),
  );
  return plan.filter((notice, index) => {
    if (notice.characterId !== 'lunatic' || !notice.lunaticInfo || completed.has(notice.id))
      return true;
    const recipient = notice.actorIds[0];
    const visit = plan.find((s, i) => {
      if (i <= index || s.asleep || s.actorIds[0] !== recipient) return false;
      if (s.kind === 'told') return s.characterId === 'exorcist';
      return (
        s.kind === 'character' &&
        findCharacter(s.characterId!)?.team === 'demon' &&
        stepBehaviour(s, night)?.kind === 'choose'
      );
    });
    // A sleeping Zombuul, for example, still learns the choice separately.
    if (!visit) return true;
    // Only modify this freshly built plan. An attack already made included the news.
    if (!completed.has(visit.id)) {
      // In small games the introduction stands in for Demon info. A later
      // choice (e.g. the Sailor's) can disable the Lunatic before the pretend
      // attack. The Lunatic can even do that themself by choosing the Goon.
      // Give the identity on time, and only bundle the picks if they work.
      if (notice.id === 'meet-lunatic') {
        const between = plan.slice(index + 1, plan.indexOf(visit));
        const canHitGoon = seatedPlayers(state).some((p) => abilityOf(state, p) === 'goon');
        if (
          between.some(
            (s) =>
              stepBehaviour(s, night)?.kind === 'choose' &&
              (s.characterId !== 'lunatic' || canHitGoon),
          )
        )
          return true;
      }
      const news = [...(visit.lunaticInfo ?? []), ...notice.lunaticInfo];
      visit.lunaticInfo = news.filter(
        (item) =>
          item.picks || !news.some((other) => other.playerId === item.playerId && other.picks),
      );
    }
    return false;
  });
}

/**
 * Where a Philosopher (or Apprentice) wakes with their gained ability: that character's slot.
 * A first-night ability (the Washerwoman's) gained on a later night is used straight after it
 * was gained: at the slot of whatever gave it (the Philosopher), or else straight after dusk.
 */
function gainedSlot(
  order: readonly string[],
  firstOrder: readonly string[],
  night: number,
  player: PlayerState,
): string {
  const gained = player.gainedAbility!;
  if (order.includes(gained)) return gained;
  if (night === player.gainedNight && firstOrder.includes(gained)) {
    const by = player.gainedBy ?? '';
    return order.includes(by) ? by : 'dusk';
  }
  return gained;
}

/**
 * Where a step that's been done tonight goes, from its id: "dreamer", or "dreamer-philosopher"
 * for a gained ability. Null if it isn't a character's: those are worked out again anyway.
 */
function doneSlot(stepId: string, order: readonly string[]): string | null {
  const first = stepId.replace(TWICE, '');
  const characterId = stepCharacterId(stepId);
  if (!findCharacter(characterId)) return null;
  const holder = GAINED.exec(first)?.[1];
  return [first, characterId, holder].find((slot) => slot && order.includes(slot)) ?? 'dusk';
}

/** The Bone Collector gave this (dead) player their ability back, and it's still working. */
export function regained(state: GameState, playerId: PlayerId): boolean {
  return remindersOn(state, playerId).some(
    (r) => r.sourceCharacterId === 'bonecollector' && r.label === 'Has Ability',
  );
}

/** Every working copy belongs in the real Demon's briefing, including in small games. */
export function workingLunatics(state: GameState): PlayerState[] {
  return seatedPlayers(state).filter(
    (p) => p.alive && abilityOf(state, p) === 'lunatic' && abilityWorks(state, p.id),
  );
}

/** Keep each hit tied to its own choice, including extra turns and duplicate Exorcists. */
export function exorcisms(state: GameState, night: number) {
  const hits: { exorcist: PlayerState; stepId: string; demonId: PlayerId }[] = [];
  if (night === 1) return hits;
  for (const step of state.completedSteps) {
    if (step.night !== night || !step.exorcism) continue;
    const { exorcistId, demonId } = step.exorcism;
    const exorcist = state.players[exorcistId];
    if (exorcist) hits.push({ exorcist, stepId: step.stepId, demonId });
  }
  return hits;
}

function barberSteps(state: GameState, night: number): NightStep[] {
  const deaths = [
    ...deathsDuring(state, { kind: 'day', day: night - 1 }),
    ...deathsDuring(state, { kind: 'night', night }),
  ].filter((d) => d.barber);
  if (!deaths.length) return [];
  const demons = seatedPlayers(state)
    .filter((p) => p.alive && characterOf(p)?.team === 'demon')
    .map((p) => p.id);
  const steps: NightStep[] = [];
  for (const [i, death] of deaths.entries()) {
    const id = i === 0 ? 'barber' : `barber@${i + 1}`;
    const pick = 'choose-' + id;
    const picked = state.completedSteps.find((s) => s.night === night && s.stepId === pick);
    const played = state.completedSteps.some((s) => s.night === night && s.stepId === id);
    let actor = demons[0];
    if (picked || (demons.length > 1 && !played)) {
      steps.push({
        id: pick,
        kind: 'character',
        characterId: 'barber',
        actorIds: [death.playerId],
      });
      actor = picked?.result.kind === 'choice' ? picked.result.playerIds[0] : undefined;
    }
    if (actor && (played || demons.includes(actor)))
      steps.push({ id, kind: 'character', characterId: 'barber', actorIds: [actor] });
  }
  return steps;
}

// Keeping the same token hides the change. Do not wake for a second
// "you start knowing" clue, but continue ordinary pretend turns.
function keptTownsfolk(state: GameState, player: GameState['players'][string]) {
  if (
    player.characterId !== 'drunk' ||
    !player.believedCharacterId ||
    (player.newRole?.source !== 'pithag' && player.newRole?.source !== 'cacklejack')
  )
    return false;
  const change = state.characterChanges.findLast((c) => c.playerId === player.id);
  return change?.from === player.believedCharacterId;
}

/** Steps for players told something tonight, and the steps each one could follow (first found). */
function toldTonight(state: GameState, night: number): Array<{ after: string[]; step: NightStep }> {
  const tonight = { kind: 'night' as const, night };
  const steps: Array<{ after: string[]; step: NightStep }> = [];
  for (const [i, wake] of state.goonWakes.entries()) {
    if (wake.night !== night || wake.afterStep === undefined || hiddenIdentities(state)) continue;
    const source = state.completedSteps[wake.afterStep];
    if (source?.night !== night || !state.seating.includes(wake.playerId)) continue;
    steps.push({
      after: [source.stepId],
      step: {
        id: `signal-goon-${i + 1}`,
        kind: 'told',
        characterId: 'goon',
        actorIds: [wake.playerId],
        newTeam: wake.alignment,
      },
    });
  }
  const introduceLunatic = (player: PlayerState, key: string, after: string[]) => {
    if (!player.alive || abilityOf(state, player) !== 'lunatic' || !abilityWorks(state, player.id))
      return;
    for (const demon of demonsInPlay(state).filter((p) => p.alive)) {
      steps.push({
        after,
        step: {
          id: `meet-lunatic-${key}-${demon.id}`,
          kind: 'told',
          characterId: 'lunatic',
          newLunaticId: player.id,
          actorIds: [demon.id],
          message: `${player.name} is the Lunatic.`,
        },
      });
    }
  };
  for (const p of seatedPlayers(state)) {
    if (
      p.gainedBy !== 'philosopher' ||
      p.gainedNight !== night ||
      p.gainedAbility !== 'lunatic' ||
      !p.gainedDemon
    )
      continue;
    const source = state.completedSteps.findLast(
      (s) =>
        s.night === night &&
        s.stepId.startsWith('philosopher') &&
        s.result.kind === 'picked' &&
        s.result.characterId === 'lunatic' &&
        (s.wokePlayerId ?? s.action?.actor.id ?? stepActor(state, s.stepId)?.id) === p.id,
    );
    if (!source) continue;
    const after = [source.stepId];
    const key = 'borrowed-' + source.stepId;
    steps.push({
      after,
      step: { id: 'youare-' + key, kind: 'youare', characterId: p.gainedDemon, actorIds: [p.id] },
    });
    // On night one, include them in the normal Demon briefing.
    if (night > 1) introduceLunatic(p, key, after);
  }
  const seen = new Map<PlayerId, number>();
  state.characterChanges.forEach((change, changeIndex) => {
    if (!samePhase(change.phase, tonight)) return;
    // Hindu has already shown this player their Traveller. An optional successor still needs telling.
    if (change.cause === 'hindu' && findCharacter(change.to)?.team === 'traveller') return;
    const n = (seen.get(change.playerId) ?? 0) + 1;
    seen.set(change.playerId, n);
    const cause =
      state.completedSteps[change.cause === 'hindu' ? change.afterStep - 1 : change.afterStep];
    const player = state.players[change.playerId];
    const id = n === 1 ? `youare-${change.playerId}` : `youare-${change.playerId}-${n}`;
    const after = [...(cause?.night === night ? [cause.stepId] : []), change.cause, change.to];
    const actorIds = [change.playerId];
    if (change.to === 'drunk' || change.to === 'lunatic') {
      if (
        player?.characterId !== change.to ||
        state.characterChanges.findLast((c) => c.playerId === change.playerId) !== change
      )
        return;
      if (keptTownsfolk(state, player)) return;
      const shown = disguise(player);
      steps.push({
        after,
        step: shown
          ? { id, kind: 'youare', characterId: shown, actorIds }
          : { id: 'choose-disguise-' + id, kind: 'character', characterId: change.to, actorIds },
      });
      // A new Lunatic has missed the opening introductions. Let each real Demon
      // learn their name separately even when there is no attack that night.
      if (shown && change.to === 'lunatic') introduceLunatic(player, String(changeIndex), after);
      return;
    }
    steps.push({ after, step: { id, kind: 'youare', characterId: change.to, actorIds } });
  });
  for (const done of state.completedSteps) {
    if (done.night !== night) continue;
    if (isStepOf(done.stepId, 'cerenovus') && done.result.kind === 'picked') {
      const [target] = done.result.playerIds;
      if (!target || !done.result.characterId) continue;
      const as = getCharacter(done.result.characterId).name;
      steps.push({
        after: [done.stepId],
        step: {
          id: `${done.stepId}-mad`,
          kind: 'told',
          characterId: 'cerenovus',
          shownCharacterId: done.result.characterId,
          chosenBy: done.wokePlayerId ?? stepActor(state, done.stepId)?.id,
          actorIds: [target],
          message: `Tomorrow you must be "mad" that you are the ${as}: try to convince everyone of it, or you might be executed.`,
        },
      });
    }
  }
  // The Demon learns who the Exorcist is, and that they don't attack tonight.
  for (const { exorcist, demonId, stepId } of exorcisms(state, night)) {
    steps.push({
      after: [stepId],
      step: {
        id: `${stepId}-told`,
        kind: 'told',
        characterId: 'exorcist',
        chosenBy: exorcist.id,
        actorIds: [demonId],
        message: hiddenIdentities(state)
          ? `${exorcist.name} is the Exorcist.`
          : `${exorcist.name} is the Exorcist. You don't wake to attack tonight.`,
      },
    });
  }
  // One private handoff per recipient. A later swap cannot add new recipients.
  for (const done of state.completedSteps) {
    const turn = done.lunaticTurn;
    if (done.night !== night || !turn) continue;
    const lunatic = state.players[turn.playerId];
    if (!lunatic) continue;
    const chose = done.result.kind === 'choice' ? done.result.playerIds : [];
    const names = chose.map((id) => playerLabel(state, id));
    const sharedId = `${done.stepId}-told`;
    const multiple = turn.demonIds.length > 1;
    // Older games may have completed the old, shared step already.
    if (multiple && state.completedSteps.some((s) => s.night === night && s.stepId === sharedId))
      continue;
    for (const id of turn.demonIds) {
      const demon = state.players[id];
      if (!demon?.alive || characterOf(demon)?.team !== 'demon') continue;
      steps.push({
        after: [done.stepId],
        step: {
          id: multiple ? sharedId + '-' + id : sharedId,
          kind: 'told',
          characterId: 'lunatic',
          actorIds: [id],
          lunaticInfo: [{ playerId: lunatic.id, picks: chose }],
          message: `${lunatic.name} is the Lunatic. Tonight they chose ${names.length > 0 ? names.join(' then ') : 'no-one'}.`,
        },
      });
    }
  }
  // The Apprentice learns the ability they gained. Only in games saved before they were shown it
  // at their own step.
  const apprenticeStep = state.completedSteps.find(
    (s) => s.night === night && s.stepId === 'apprentice' && s.result.kind === 'choice',
  );
  const apprentice = apprenticeStep
    ? seatedPlayers(state).find((p) => p.characterId === 'apprentice' && p.gainedAbility)
    : undefined;
  if (apprentice?.gainedAbility) {
    steps.push({
      after: ['apprentice'],
      step: {
        id: 'apprentice-told',
        kind: 'told',
        characterId: 'apprentice',
        shownCharacterId: apprentice.gainedAbility,
        actorIds: [apprentice.id],
        message: "You have this character's ability.",
      },
    });
  }
  const gifts = state.reminders.filter(
    (r) => r.sourceCharacterId === 'barista' && samePhase(r.phase, tonight),
  );
  for (const gift of gifts) {
    const source = gift.sourcePlayerId && state.players[gift.sourcePlayerId];
    const slot = source ? stepIdOf(source, 'barista') : 'barista';
    steps.push({
      after: [slot],
      step: {
        id: `${slot}-told`,
        kind: 'told',
        characterId: 'barista',
        actorIds: [gift.playerId],
        message:
          gift.label === 'Acts Twice'
            ? 'Until dusk, your ability works twice.'
            : 'Until dusk, you are sober and healthy, and any info you get is true.',
      },
    });
  }
  return steps;
}

/** The first step of the night that hasn't been completed, or undefined when only dawn is left. */
export function currentStep(state: GameState, plan: readonly NightStep[], night: number) {
  const done = new Set(state.completedSteps.filter((s) => s.night === night).map((s) => s.stepId));
  return plan.find((s) => !done.has(s.id));
}

export interface EvilTeam {
  demon: PlayerState | undefined;
  minions: PlayerState[];
  evilTravellers: PlayerState[];
}

export function evilTeam(state: GameState): EvilTeam {
  const players = seatedPlayers(state);
  const demons = players.filter((p) => characterOf(p)?.team === 'demon');
  return {
    // After a starpass the old Demon is still a (dead) Imp: the living one is the Demon.
    demon: demons.find((p) => p.alive) ?? demons[0],
    minions: players.filter((p) => characterOf(p)?.team === 'minion'),
    evilTravellers: players.filter(
      (p) =>
        isTraveller(p) &&
        alignmentOf(p) === 'evil' &&
        !state.characterChanges.some((c) => c.playerId === p.id && c.cause === 'hindu'),
    ),
  };
}

/** Every Demon in play (the Pit-Hag can make more than one), alive first. */
export function demonsInPlay(state: GameState): PlayerState[] {
  const demons = seatedPlayers(state).filter((p) => characterOf(p)?.team === 'demon');
  return [...demons.filter((p) => p.alive), ...demons.filter((p) => !p.alive)];
}

/** Display name for a step, e.g. "Fortune Teller", "Minion info". */
export function stepTitle(step: NightStep): string {
  switch (step.kind) {
    case 'dusk':
      return 'Dusk';
    case 'dawn':
      return 'Dawn';
    case 'minioninfo':
      return 'Minion info';
    case 'demoninfo':
      return 'Demon info';
    case 'travellerinfo':
      return 'Evil Travellers';
    case 'character':
    case 'storyteller': {
      const name = getCharacter(step.characterId!).name;
      const title = step.holder ? `${name} (${getCharacter(step.holder).name})` : name;
      return step.twice ? `${title} again` : title;
    }
    case 'youare':
      return step.id.startsWith('youare-borrowed-')
        ? `Lunatic · Show ${getCharacter(step.characterId!).name}`
        : `New ${getCharacter(step.characterId!).name}`;
    case 'told':
      if (step.newTeam) return 'Goon · New team';
      if (step.tor) return 'Tor · Private reveal';
      if (step.otherTwin) return 'Tor · Other Twin';
      if (step.storm) return 'Storm Catcher';
      if (step.duchess) return 'Duchess visit';
      if (step.id === 'meet-lunatic' || step.newLunaticId) return 'Meet the Lunatic';
      if (step.characterId === 'lunatic') return 'Lunatic’s choice';
      return `Chosen by the ${getCharacter(step.characterId!).name}`;
  }
}
