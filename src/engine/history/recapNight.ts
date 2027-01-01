import { torReveal } from './recapExtras';
import { getCharacter } from '../../data/characters';
import { named, note, strong, type NotePart } from '../day/note';
import type { StepResult } from '../model/events';
import type { PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { evilInfoCard, nightContext } from '../night/brief';
import { exorcisms, type NightStep } from '../night/plan';
import { grandchildren, savedBy, type KillCause } from '../resolution/kill';
import { abilityStatus, failedGain } from '../selectors/status';
import { alignmentOf, characterOf } from '../selectors/players';
import { possibleAlignments, registersAs } from '../selectors/registration';
import {
  died,
  flawOf,
  info,
  negative,
  positive,
  seemedToDie,
  side,
  type Scene,
  type Told,
} from './recapScene';

/** A night step being told. */
interface StepScene extends Scene {
  night: number;
  actor: PlayerState;
  /** Whoever woke, to start the sentence with. */
  me: NotePart;
  /** The players chosen, or shown. */
  chosen: PlayerId[];
  /** Them, in words: "[Chef] Ann and themself". */
  them: NotePart[];
  /** Their ability worked. */
  sober: boolean;
}

/**
 * One night step: who woke, what they chose or learned, and what came of it. Null when there's
 * nothing to say: routine steps (Minion and Demon info, "You are", the Spy), ones that were
 * skipped, and nights someone chose to wait.
 */
export function tellStep(
  scene: Scene,
  step: NightStep,
  night: number,
  result: StepResult,
): Told | null {
  const { before } = scene;
  if (step.tor) return torReveal(scene, step.actorIds[0]!, step.tor);
  if (step.characterId === 'shabaloth' && step.id.startsWith('before-turn-')) {
    const [back] = scene.take('PlayerResurrected');
    return back
      ? {
          title: 'Shabaloth',
          icon: { characterId: 'shabaloth' },
          lines: [
            note`${scene.who(back.playerId)} ${positive('came back to life')} (regurgitated)`,
          ],
        }
      : null;
  }
  if (
    step.id.startsWith('choose-disguise-') ||
    step.id.startsWith('choose-twin-') ||
    step.id.startsWith('choose-barber')
  )
    return null;
  if (
    step.characterId === 'eviltwin' &&
    step.kind === 'character' &&
    step.actorIds.length === 2 &&
    result.kind === 'done' &&
    scene.after.completedSteps.at(-1)?.wokePlayerId === step.actorIds[0]
  ) {
    const [owner, twin] = step.actorIds;
    const partner = twin ? before.players[twin] : null;
    if (owner && partner?.characterId)
      return {
        title: 'Evil Twin',
        icon: { characterId: 'eviltwin' },
        lines: [
          note`${scene.who(owner)} and ${scene.who(partner.id)}, the ${named(partner.characterId)}, met as Twins.`,
        ],
      };
  }
  if (step.newLunaticId)
    return {
      title: 'Lunatic',
      icon: { characterId: 'lunatic' },
      lines: [
        note`${scene.who(step.actorIds[0]!)} learned ${scene.who(step.newLunaticId)} was the Lunatic.`,
      ],
    };
  if (step.otherTwin) {
    const { playerId, characterId } = step.otherTwin;
    return {
      title: 'Tor',
      icon: { characterId: 'tor' },
      lines: [
        note`${scene.who(step.actorIds[0]!)} had a private Twin visit about ${scene.ledBy(characterId, playerId).who(playerId)}, the ${named(characterId)}.`,
      ],
    };
  }
  if (
    before.storytellerCharacters.includes('toymaker') &&
    (step.kind === 'minioninfo' || step.kind === 'demoninfo')
  ) {
    const card = evilInfoCard(before, step);
    const recipients = scene.everyone(step.actorIds);
    const lines: NotePart[][] = [];
    if (card.demon)
      lines.push(note`${recipients} learned ${scene.who(card.demon.id)} was the Demon.`);
    if (step.kind === 'demoninfo') {
      if (card.minions.length)
        lines.push(
          note`${recipients} learned ${card.minions.length === 1 ? 'their Minion was' : 'their Minions were'} ${scene.everyone(card.minions.map((p) => p.id))}.`,
        );
      for (const lunatic of card.lunatics ?? [])
        lines.push(note`${recipients} learned ${scene.who(lunatic.id)} was the Lunatic.`);
      if (card.bluffs.length)
        lines.push(
          note`${recipients} received bluffs: ${card.bluffs.flatMap((id, i) => [...(i ? [', '] : []), named(id)])}.`,
        );
    }
    return lines.length ? { title: 'Toymaker', icon: { characterId: 'toymaker' }, lines } : null;
  }
  if (step.storm) {
    const { characterId, holderIds } = step.storm;
    const holders = holderIds.length
      ? note`${scene.everyone(holderIds)} had the ${named(characterId)}`
      : note`the ${named(characterId)} was out of play`;
    return {
      title: 'Storm Catcher',
      icon: { characterId: 'stormcatcher' },
      lines: [note`${scene.everyone(step.actorIds)} learned ${holders}.`],
    };
  }
  if (step.duchess) {
    const { number, incorrect } = step.duchess;
    const count = before.completedSteps.find(
      (s) => s.night === night && s.result.kind === 'duchess',
    )?.result;
    return {
      title: 'Duchess',
      icon: { characterId: 'duchess' },
      lines: [
        note`${scene.who(step.actorIds[0]!)} learned ${info(String(number))}${incorrect ? negative(count?.kind === 'duchess' ? ` (false, the count was ${count.evil})` : ' (false)') : ''}`,
      ],
    };
  }
  const actor = before.players[step.actorIds[0] ?? ''];
  const characterId = step.characterId;
  if (step.kind !== 'character' || !characterId || !actor) return null;
  const chosen = [...new Set('playerIds' in result ? result.playerIds : [])];
  const others = chosen.filter((id) => id !== actor.id);
  const told = scene.ledBy(characterId, actor.id);
  const s: StepScene = {
    ...told,
    night,
    actor,
    me: told.who(actor.id),
    chosen,
    them:
      others.length === chosen.length
        ? told.everyone(chosen)
        : others.length === 0
          ? ['themself']
          : note`${others.flatMap((id) => [told.who(id), ' and '])}themself`,
    sober: nightContext(before, night, actor, () => '').sober,
  };
  const flaw = ownAbility(characterId, result)
    ? (flawOf(
        before,
        actor.id,
        result.kind === 'choice' || result.kind === 'picked' ? 'effect' : 'info',
      ) ?? goonFlaw(s, result))
    : undefined;
  const main =
    (result.kind === 'done' || result.kind === 'declined') && result.toymaker
      ? [
          result.kind === 'done'
            ? note`The ${named('toymaker')} kept ${s.me} asleep`
            : note`${s.me} chose ${info('no attack')} with the ${named('toymaker')}${characterId === 'po' ? ' (3 attacks next time)' : ''}`,
          ...passiveEffects(s, step),
        ]
      : result.kind === 'done'
        ? slept(s, step)
        : mainLines(s, characterId, result);
  const lines = [...main, ...s.rest()];
  if (lines.length === 0) return null;
  return {
    title: getCharacter(characterId).name,
    icon: {
      characterId,
      ...(actor.characterId === characterId && { alignment: alignmentOf(actor) }),
    },
    lines,
    ...(flaw && { note: flaw }),
  };
}

/** They used an ability of their own, so being drunk or poisoned matters. */
function ownAbility(characterId: CharacterId, { kind }: StepResult): boolean {
  return (
    kind !== 'done' &&
    kind !== 'declined' &&
    // The Lunatic's was never real, and the Barber's swap is the Barber's.
    characterId !== 'lunatic' &&
    characterId !== 'barber'
  );
}

/** Choosing the Goon first makes them drunk for that very choice: that's why it did nothing. */
function goonFlaw(s: StepScene, { kind }: StepResult): NotePart[] | undefined {
  const [drunk] = s.take(
    'ReminderAdded',
    (e) => e.sourceCharacterId === 'goon' && e.label === 'Drunk' && e.playerId === s.actor.id,
  );
  if (
    !drunk ||
    abilityStatus(s.before, s.actor.id).soberAndHealthy ||
    ((s.actor.gainedAbility ?? s.actor.characterId) === 'assassin' && s.sober)
  )
    return undefined;
  // Attacks before the Goon's still worked: the line says who died.
  const several = kind === 'choice' && s.chosen.length > 1;
  return note`${strong('Drunk')} until dusk (the ${named('goon')})${
    several ? [] : kind === 'choice' || kind === 'picked' ? ': no effect' : ': may be false'
  }`;
}

function mainLines(
  s: StepScene,
  characterId: CharacterId,
  result: Exclude<StepResult, { kind: 'done' }>,
): NotePart[][] {
  const { me, chosen, them } = s;
  switch (result.kind) {
    case 'duchess':
      return [];
    case 'choice': {
      const told = CHOICES[characterId];
      if (told) return told(s);
      return getCharacter(characterId).team === 'demon' ? attack(s) : [note`${me} chose ${them}`];
    }
    case 'yesno':
      return [yesNo(s, characterId, result.value)];
    case 'number':
      return [numberLine(s, characterId, result.value)];
    case 'oneOfTwo':
      return [
        result.shownCharacterId === null
          ? note`${me} learned ${info('no Outsiders')} are in play`
          : note`${me} was shown ${them}: one is the ${named(result.shownCharacterId)}`,
      ];
    case 'character': {
      const shown = named(result.characterId);
      if (characterId === 'undertaker') {
        return [note`${me} learned ${them} was the ${shown}`];
      }
      // The Ravenkeeper's choice, or whoever agreed to show the Harlot.
      const verb = characterId === 'harlot' ? 'visited' : 'chose';
      return [note`${me} ${verb} ${them} and learned they're the ${shown}`, ...deaths(s)];
    }
    case 'pair': {
      const shown = result.characterIds.flatMap((id, i): NotePart[] => [
        ...(i === 0 ? [] : [characterId === 'dreamer' ? ' or the ' : ', ']),
        named(id),
      ]);
      if (characterId === 'godfather')
        return [
          shown.length
            ? note`${me} was shown these Outsiders · ${shown}`
            : note`${me} learned there were no Outsiders`,
        ];
      // The Lunatic's first night: made-up Minions and bluffs, as if they were the Demon.
      return characterId === 'lunatic'
        ? [
            ...(chosen.length > 0
              ? [
                  note`${me} was shown ${them} as their ${chosen.length === 1 ? 'Minion' : 'Minions'}`,
                ]
              : []),
            ...(shown.length > 0 ? [note`${me} was shown these bluffs: ${shown}`] : []),
          ]
        : [note`${me} chose ${them}: the ${shown}`];
    }
    case 'picked':
      return result.characterId === null ? [] : picked(s, characterId, result.characterId);
    case 'players':
      if (result.grandchildId && result.shownCharacterId)
        return [
          note`${me} was shown ${them} as the ${named(result.shownCharacterId)}. Their real grandchild was ${s.who(result.grandchildId)}`,
        ];
      if (result.shownCharacterId)
        return [note`${me} was shown ${them} as the ${named(result.shownCharacterId)}`];
      return [
        characterId === 'grandmother'
          ? note`${me} learned ${them} is their grandchild`
          : note`${me} was shown ${them}: one is the Demon`,
      ];
    case 'declined':
      // Waiting says nothing, except the Po's: it's how they get 3 attacks.
      return characterId === 'po' ? [note`${me} chose ${info('no-one')}: 3 attacks next time`] : [];
  }
}

/** What each character's choice of players did. Demons attack; anyone else not here just "chose". */
const CHOICES: Partial<Record<CharacterId, (s: StepScene) => NotePart[][]>> = {
  // Trouble Brewing
  poisoner: ({ me, them }) => [note`${me} poisoned ${them}`],
  monk: ({ me, them }) => [note`${me} protected ${them}`],
  butler: ({ me, them }) => [note`${me} chose ${them} as their Master`],

  // Sects & Violets
  witch: ({ me, them }) => [note`${me} cursed ${them}`],
  // If it's the Demon, the lines after say who they each became.
  snakecharmer: ({ me, them }) => [note`${me} chose ${them}`],
  barber: ({ me, them }) => [note`${me} swapped ${them}`],

  // Bad Moon Rising
  sailor: (s) => {
    const drunk = madeDrunk(s);
    const until = note`${strong('drunk')} until dusk`;
    return [
      note`${s.me} chose ${s.them}${
        drunk === undefined
          ? []
          : drunk === s.actor.id
            ? note` and is ${until}`
            : note`, who is ${until}`
      }`,
    ];
  },
  innkeeper: (s) => {
    const drunk = madeDrunk(s);
    if (drunk === s.actor.id)
      return [
        note`${s.me} chose ${s.them} and became ${strong('drunk')}. Neither was protected by the Innkeeper.`,
      ];
    return [
      note`${s.me} protected ${s.them}${
        drunk ? note`: ${s.who(drunk)} is ${strong('drunk')} until dusk` : []
      }`,
    ];
  },
  exorcist: (s) => [
    note`${s.me} chose ${s.them}${
      exorcisms(s.after, s.night).some(
        (hit) => hit.exorcist.id === s.actor.id && hit.demonId === s.chosen[0],
      )
        ? note`, so the Demon ${positive("didn't wake")}`
        : []
    }`,
  ],
  professor: (s) => {
    const back = s.take('PlayerResurrected').length > 0;
    return [
      note`${s.me} chose ${s.them}${
        back ? note`, who ${positive('came back to life')}` : ': nothing happened'
      }`,
    ];
  },
  devilsadvocate: ({ me, them }) => [note`${me} protected ${them} from execution`],
  godfather: (s) => fates(s, note`${s.me} chose ${s.them}`, s.chosen, 'other'),
  assassin: (s) => fates(s, note`${s.me} chose ${s.them}`, s.chosen, 'assassin'),
  gossip: (s) => {
    const dead = s.take('PlayerDied').map((e) => e.playerId);
    return [
      note`${s.me}'s statement was true${
        dead.length > 0
          ? note`, so ${s.everyone(dead)} ${died}`
          : note`, but ${positive('nobody died')}`
      }`,
    ];
  },
  // Only worth saying if they died.
  tinker: (s) =>
    s.take('PlayerDied', (e) => e.playerId === s.actor.id).map(() => note`${s.me} ${died}`),
  moonchild: (s) => {
    const choice = s.before.moonchildChoices.find(
      (c) => c.moonchildId === s.actor.id && c.day === s.night - 1,
    );
    const chosen = choice && s.before.players[choice.chosenId];
    if (!chosen) return [];
    const start = note`${s.me} had chosen ${s.who(chosen.id)}`;
    // Only a good player dies.
    const good = choice.good ?? possibleAlignments(s.before, chosen).includes('good');
    if (!good && chosen.alive && s.sober && alignmentOf(chosen) !== 'evil')
      return [
        note`${start}, who counted as ${side('evil')} when chosen. ${positive('Nobody died')}`,
      ];
    return chosen.alive && s.sober && !good
      ? [note`${start}, who's ${side('evil')}: ${positive('nobody died')}`]
      : fates(s, start, [chosen.id], 'other');
  },
  lunatic: ({ me, them }) => [note`${me} thought they attacked ${them}`],
  pukka: (s) => {
    const poisoned = s.take(
      'ReminderAdded',
      (e) => e.sourceCharacterId === 'pukka' && e.label === 'Poisoned',
    );
    return [
      note`${s.me} ${poisoned.length > 0 ? 'poisoned' : 'chose'} ${s.them}`,
      ...pukkaDeaths(s),
    ];
  },
  shabaloth: (s) => {
    const back = s.take('PlayerResurrected').map((e) => e.playerId);
    return [
      ...(back.length > 0
        ? [note`${s.everyone(back)} ${positive('came back to life')} (regurgitated)`]
        : []),
      ...attack(s),
    ];
  },

  // Travellers
  bureaucrat: ({ me, them }) => [note`${me} gave ${them} ${info('3 votes')}`],
  thief: ({ me, them }) => [note`${me} gave ${them} a ${info('negative vote')}`],
  // Games saved before the Apprentice was shown their ability at their own step.
  apprentice: (s) =>
    s.take('AbilityGained').map((e) => note`${s.me} gained the ${named(e.characterId)}'s ability`),
  barista: (s) => {
    const gift = s.take('ReminderAdded', (e) => e.sourceCharacterId === 'barista')[0];
    if (!gift) return [note`${s.me} chose ${s.them}`];
    const helped = s.who(gift.playerId);
    return [
      gift.label === 'Acts Twice'
        ? note`${s.me} let ${helped} use their ability ${info('twice')} until dusk`
        : note`${s.me} made ${helped} ${info('sober and healthy')} until dusk`,
    ];
  },
  bonecollector: ({ me, them }) => [note`${me} gave ${them} their ability back until dusk`],
  // Recorded as a plain choice only when they wouldn't show who they are.
  harlot: ({ me, them }) => [note`${me} visited ${them}, who didn't agree`],
};

/**
 * Who their choice made drunk, if anyone. By player, not by character: an Apprentice with the
 * Sailor's ability is recorded as the Apprentice.
 */
function madeDrunk(s: StepScene): PlayerId | undefined {
  return s.take('ReminderAdded', (e) => e.label === 'Drunk' && e.sourcePlayerId === s.actor.id)[0]
    ?.playerId;
}

/** A Demon attacks: one player, several, or themself. */
function attack(s: StepScene): NotePart[][] {
  const self = s.chosen.length === 1 && s.chosen[0] === s.actor.id;
  return fates(s, note`${s.me} ${self ? 'chose' : 'attacked'} ${s.them}`, s.chosen, 'demon');
}

/**
 * How the players someone went for fared, and anyone else it killed: "Zoe attacked Em, who died",
 * "…: Em and Sam died", "…: Mia died instead", "…: nobody died". A start that's about them already
 * (`aboutThem`, or they chose themself) carries on: "… and died", "…, but didn't die".
 */
function fates(
  s: StepScene,
  start: NotePart[],
  targets: readonly PlayerId[],
  cause: KillCause,
  aboutThem = targets.length === 1 && targets[0] === s.actor.id,
): NotePart[][] {
  const only = targets.length === 1 ? targets[0] : undefined;
  const andThen = aboutThem ? ' and ' : ', who ';
  const dead = s.take('PlayerDied').map((e) => e.playerId);
  const seemed = s.take('PlayerSeemedToDie').map((e) => e.playerId);
  const hit = targets.filter((id) => dead.includes(id));
  const others = dead.filter((id) => !targets.includes(id));
  const seemedLines = seemed
    .filter((id) => id !== only)
    .map((id) => note`${s.who(id)} ${seemedToDie}`);

  if (hit.length > 0) {
    const everyoneDied = hit.length === targets.length;
    const outcome = !everyoneDied
      ? note`: ${s.everyone(hit)} ${died}`
      : hit.length === 1
        ? note`${andThen}${died}`
        : note`: ${negative(hit.length === 2 ? 'both died' : `all ${hit.length} died`)}`;
    return [note`${start}${outcome}`, ...alsoDied(s, others, dead), ...seemedLines];
  }
  if (others.length > 0) return [note`${start}: ${s.everyone(others)} ${died} instead`];
  if (only && seemed.includes(only)) return [note`${start}${andThen}${seemedToDie}`];
  if (seemed.length > 0) return [start, ...seemedLines];
  if (only && !s.before.players[only]?.alive) return [note`${start}${andThen}was already dead`];
  // Whose doing it was, unless their own icon says it (the Soldier, the Fool).
  const by = only && s.sober && !s.intervention(only) ? savedBy(s.before, only, cause) : null;
  const why = by && by !== s.before.players[only!]?.characterId ? s.because(by) : [];
  return [
    note`${start}${aboutThem ? ', but ' : ': '}${positive(aboutThem ? "didn't die" : 'nobody died')}${why}`,
  ];
}

/** Others who died with them: the Grandmother, if it was her grandchild. */
function alsoDied(
  s: StepScene,
  others: readonly PlayerId[],
  dead: readonly PlayerId[],
): NotePart[][] {
  const families = grandchildren(s.before);
  return others.map((id) => {
    const family = families.find((f) => f.grandmother.id === id && dead.includes(f.grandchild));
    return family
      ? note`${s.who(id)} ${died} too: ${s.who(family.grandchild)} was their grandchild`
      : note`${s.who(id)} ${died} too`;
  });
}

/** Just who died, for steps where that's the whole story. */
function deaths(s: StepScene): NotePart[][] {
  const dead = s.take('PlayerDied').map((e) => e.playerId);
  return [
    ...(dead.length > 0
      ? [note`${s.everyone(dead)} ${dead.length === 2 ? negative('both died') : died}`]
      : []),
    ...s.take('PlayerSeemedToDie').map((e) => note`${s.who(e.playerId)} ${seemedToDie}`),
  ];
}

/** Whoever the Pukka poisoned before: they die now (unless something protects them). */
function pukkaDeaths(s: StepScene): NotePart[][] {
  const healed = s.take('ReminderRemoved').map((e) => e.reminderId);
  const victims = s.before.reminders
    .filter((r) => healed.includes(r.id) && r.sourceCharacterId === 'pukka')
    .map((r) => r.playerId)
    // Already dead: nothing left for the poison to do.
    .filter((id) => s.before.players[id]?.alive);
  const were = victims.length === 1 ? 'was' : 'were';
  return victims.length === 0
    ? []
    : fates(s, note`${s.everyone(victims)} ${were} poisoned earlier`, victims, 'demon', true);
}

/** A Demon the Exorcist chose doesn't wake, but what it did before can still catch up. */
function slept(s: StepScene, step: NightStep): NotePart[][] {
  if (!step.asleep) return [];
  const happened = passiveEffects(s, step);
  return happened.length > 0
    ? [note`${s.me} didn't wake${s.because('exorcist')}`, ...happened]
    : [];
}

function passiveEffects(s: StepScene, step: NightStep): NotePart[][] {
  return step.characterId === 'pukka'
    ? pukkaDeaths(s)
    : s
        .take('PlayerResurrected')
        .map((e) => note`${s.who(e.playerId)} ${positive('came back to life')} (regurgitated)`);
}

function picked(s: StepScene, characterId: CharacterId, pick: CharacterId): NotePart[][] {
  const { me, chosen, them } = s;
  const it = named(pick);
  switch (characterId) {
    case 'cacklejack': {
      const change = s.take('CharacterChanged', (e) => e.cause === 'cacklejack')[0];
      return change ? [note`${s.who(change.playerId)} ${strong('became the ', it)}`] : [];
    }
    case 'cerenovus':
      return [note`${me} made ${them} ${strong('mad')} that they're the ${it}`];
    case 'pithag': {
      const turned = s.take('CharacterChanged', (e) => e.cause === 'pithag').length > 0;
      return [
        turned
          ? note`${me} turned ${them} ${strong('into the ', it)}`
          : note`${me} chose ${them} and the ${it}: nothing happened`,
        ...deaths(s),
      ];
    }
    case 'philosopher':
      s.take('PhilosopherChose');
      return [
        note`${me} ${failedGain(s.after, s.actor.id) ? 'chose' : 'gained'} the ${it}'s ability`,
      ];
    case 'apprentice':
      // The Storyteller gave it, and they were shown it (with the twin or red herring it needed).
      s.take('AbilityGained');
      s.take('TwinChosen');
      s.take('RedHerringSet');
      return [note`${me} gained the ${it}'s ability`];
    case 'gambler': {
      const guess = note`${me} guessed ${chosen[0] === s.actor.id ? "they're" : note`${them} is`} the ${it}`;
      if (!s.sober) return [guess];
      const dead = s.take('PlayerDied').map((e) => e.playerId);
      if (dead.includes(s.actor.id)) {
        return [
          note`${guess}: ${negative('wrong')}, so they ${died}`,
          ...alsoDied(
            s,
            dead.filter((id) => id !== s.actor.id),
            dead,
          ),
        ];
      }
      // Alive: they were right, something stopped it, or whoever it was registered as that.
      const target = s.before.players[chosen[0] ?? ''];
      const right = target ? registersAs(target, pick, s.before) : 'maybe';
      if (right === 'maybe') return [note`${guess}, and ${positive('lived')}`];
      if (right === 'yes') return [note`${guess}: ${positive('right')}`];
      const by = savedBy(s.before, s.actor.id, 'other');
      return [
        note`${guess}: ${negative('wrong')}, but they ${positive("didn't die")}${by ? s.because(by) : []}`,
      ];
    }
    case 'courtier': {
      const inPlay = Object.values(s.before.players).some((p) => p.characterId === pick);
      return [note`${me} chose the ${it}${s.sober && !inPlay ? ", which wasn't in play" : []}`];
    }
    default:
      return [
        chosen.length > 0 ? note`${me} chose ${them} and the ${it}` : note`${me} chose the ${it}`,
      ];
  }
}

function yesNo(s: StepScene, characterId: CharacterId, yes: boolean): NotePart[] {
  const { me, chosen, them, before } = s;
  const answer = yes ? positive('yes') : negative('no');
  switch (characterId) {
    case 'seamstress':
      return note`${me} chose ${them}: ${answer}, ${yes ? 'the same side' : 'different sides'}`;
    case 'flowergirl':
      return note`${me} was told ${answer}, ${yes ? 'a' : 'no'} Demon voted`;
    case 'towncrier':
      return note`${me} was told ${answer}, ${yes ? 'a' : 'no'} Minion nominated`;
    case 'fortuneteller': {
      // Why a "yes" with no Demon there.
      const herring = chosen.find((id) => id === before.redHerringId);
      const demon = chosen.some((id) => characterOf(before.players[id]!)?.team === 'demon');
      return note`${me} chose ${them}: ${answer}${
        yes && herring && !demon ? note` (${s.who(herring)} is the red herring)` : []
      }`;
    }
    default:
      return chosen.length > 0
        ? note`${me} chose ${them}: ${answer}`
        : note`${me} was told ${answer}`;
  }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function numberLine(s: StepScene, characterId: CharacterId, n: number): NotePart[] {
  const { me, chosen, them } = s;
  switch (characterId) {
    case 'chef':
      return note`${me} learned ${info(plural(n, 'pair', 'pairs'))} of evil players`;
    case 'empath':
      return note`${me} learned ${info(plural(n, 'evil neighbour', 'evil neighbours'))}`;
    case 'clockmaker':
      return note`${me} learned the Demon is ${info(plural(n, 'step', 'steps'))} from its nearest Minion`;
    case 'oracle':
      return note`${me} learned ${info(plural(n, 'dead player', 'dead players'))} ${n === 1 ? 'is' : 'are'} evil`;
    case 'juggler':
      return note`${me} learned ${info(plural(n, 'guess', 'guesses'))} ${n === 1 ? 'was' : 'were'} right`;
    case 'mathematician':
      return note`${me} learned ${info(plural(n, 'ability', 'abilities'))} worked abnormally`;
    case 'chambermaid':
      return note`${me} chose ${them}: ${info(`${n} woke`)} tonight`;
    default:
      return chosen.length > 0
        ? note`${me} chose ${them}: ${info(String(n))}`
        : note`${me} was shown ${info(String(n))}`;
  }
}
