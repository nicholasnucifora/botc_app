import type { RunnerState } from '../app/nightRunner';
import { BAD_MOON_RISING, SECTS_AND_VIOLETS, TROUBLE_BREWING } from '../data/scripts';
import type { GameEvent } from '../engine/model/events';
import { replay } from '../engine/reducer';
import { seatEvents, until, type SeatSpec } from '../engine/testing/builders';
import { nightContext } from '../engine/night/brief';
import { buildNightPlan, stepBehaviour, type NightStep } from '../engine/night/plan';

const tables = {
  violet: {
    script: SECTS_AND_VIOLETS,
    roles: [
      'philosopher',
      'witch',
      'clockmaker',
      'dreamer',
      'vortox',
      'eviltwin',
      'sage',
      'juggler',
      'artist',
      'seamstress',
    ],
    bluffs: ['barber', 'mathematician', 'snakecharmer'],
  },
  trouble: {
    script: TROUBLE_BREWING,
    roles: [
      'empath',
      'poisoner',
      'monk',
      'washerwoman',
      'imp',
      'slayer',
      'soldier',
      'spy',
      'librarian',
      'fortuneteller',
    ],
    bluffs: ['chef', 'mayor', 'virgin'],
  },
  moon: {
    script: BAD_MOON_RISING,
    roles: [
      'chambermaid',
      'devilsadvocate',
      'innkeeper',
      'gambler',
      'shabaloth',
      'gossip',
      'sailor',
      'assassin',
      'pacifist',
      'exorcist',
    ],
    bluffs: ['fool', 'tealady', 'grandmother'],
  },
};
export const cast = [
  'Maya',
  'Theo',
  'Isla',
  'Leo',
  'Ella',
  'Felix',
  'Jade',
  'Owen',
  'Nina',
  'Finn',
];
type Scene = {
  group: string;
  label: string;
  table: keyof typeof tables;
  step: string;
  night?: number;
  change?: Record<string, string>;
  extra?: GameEvent[];
  turn?: Partial<RunnerState>;
  special?: NightStep;
};
const attack = { choices: ['jade', 'theo'] };
const fortune = { choices: ['theo', 'ella'] };
export const playerExamples = {
  philosopher: {
    group: 'Choices',
    label: 'Philosopher · Good character',
    table: 'violet',
    step: 'philosopher',
  },
  cerenovus: {
    group: 'Choices',
    label: 'Cerenovus · Player then character',
    table: 'violet',
    step: 'cerenovus',
    change: { Theo: 'cerenovus' },
  },
  pithag: {
    group: 'Choices',
    label: 'Pit-Hag · Full script',
    table: 'violet',
    step: 'pithag',
    night: 2,
    change: { Theo: 'pithag' },
  },
  poisoner: {
    group: 'Choices',
    label: 'Poisoner · One player',
    table: 'trouble',
    step: 'poisoner',
  },
  fortune: {
    group: 'Choices',
    label: 'Fortune Teller · Two players',
    table: 'trouble',
    step: 'fortuneteller',
  },
  seamstress: {
    group: 'Choices',
    label: 'Seamstress · Optional check',
    table: 'violet',
    step: 'seamstress',
  },
  shabaloth: {
    group: 'Choices',
    label: 'Shabaloth · Attack order',
    table: 'moon',
    step: 'shabaloth',
    night: 2,
  },
  marked: {
    group: 'Choices',
    label: 'Shabaloth · Both marked',
    table: 'moon',
    step: 'shabaloth',
    night: 2,
    turn: attack,
  },
  toymaker: {
    group: 'Choices',
    label: 'Toymaker · Skip an attack',
    table: 'trouble',
    step: 'imp',
    night: 2,
    extra: [{ type: 'StorytellerCharacterAdded', characterId: 'toymaker' }],
  },
  tor: {
    group: 'Choices',
    label: 'Tor · Hidden role',
    table: 'trouble',
    step: 'fortuneteller',
    extra: [{ type: 'StorytellerCharacterAdded', characterId: 'tor' }],
  },
  character: {
    group: 'Handing back',
    label: 'Philosopher · Character picked',
    table: 'violet',
    step: 'philosopher',
    turn: { stage: 'handback', picked: 'mathematician' },
  },
  declined: {
    group: 'Handing back',
    label: 'Philosopher · Not tonight',
    table: 'violet',
    step: 'philosopher',
    turn: { stage: 'handback', declined: true },
  },
  picks: {
    group: 'Handing back',
    label: 'Fortune Teller · Two picks',
    table: 'trouble',
    step: 'fortuneteller',
    turn: { stage: 'handback', ...fortune },
  },
  order: {
    group: 'Handing back',
    label: 'Shabaloth · Confirmed order',
    table: 'moon',
    step: 'shabaloth',
    night: 2,
    turn: { stage: 'handback', ...attack },
  },
  empath: {
    group: 'Clues',
    label: 'Empath · Number',
    table: 'trouble',
    step: 'empath',
    turn: { answer: 1 },
  },
  yes: {
    group: 'Clues',
    label: 'Fortune Teller · Yes',
    table: 'trouble',
    step: 'fortuneteller',
    turn: { ...fortune, view: 'answer', answer: true },
  },
  no: {
    group: 'Clues',
    label: 'Fortune Teller · No',
    table: 'trouble',
    step: 'fortuneteller',
    turn: { choices: ['maya', 'isla'], view: 'answer', answer: false },
  },
  washerwoman: {
    group: 'Clues',
    label: 'Washerwoman · One of two',
    table: 'trouble',
    step: 'washerwoman',
  },
  librarian: {
    group: 'Clues',
    label: 'Librarian · No Outsiders',
    table: 'trouble',
    step: 'librarian',
  },
  chambermaid: {
    group: 'Clues',
    label: 'Chambermaid · Count',
    table: 'moon',
    step: 'chambermaid',
    turn: { choices: ['isla', 'theo'], view: 'answer', answer: 1 },
  },
  spy: { group: 'Grimoire', label: 'Spy · First night', table: 'trouble', step: 'spy' },
  spySecond: {
    group: 'Grimoire',
    label: 'Spy · Monk & overlapping clues',
    table: 'trouble',
    step: 'spy',
    night: 2,
  },
  spyStack: {
    group: 'Grimoire',
    label: 'Spy · Five marks on Maya',
    table: 'trouble',
    step: 'spy',
    night: 2,
  },
  spyOverflow: {
    group: 'Grimoire',
    label: 'Spy · Six marks on Felix',
    table: 'trouble',
    step: 'spy',
    night: 2,
  },
  duchess: {
    group: 'Clues',
    label: 'Duchess · Private count',
    table: 'trouble',
    step: 'duchess',
    night: 2,
    special: {
      id: 'duchess',
      kind: 'storyteller',
      actorIds: ['theo'],
      duchess: { number: 1, incorrect: false },
    },
  },
  storm: {
    group: 'Clues',
    label: 'Storm Catcher · Favoured player',
    table: 'trouble',
    step: 'storm',
    special: {
      id: 'storm',
      kind: 'storyteller',
      actorIds: ['ella'],
      storm: { characterId: 'monk', holderIds: ['isla'] },
    },
  },
  dreamerPick: {
    group: 'Dreamer',
    label: 'Dreamer · You chose',
    table: 'violet',
    step: 'dreamer',
    turn: { stage: 'handback', choices: ['owen'] },
  },
  dreamer: {
    group: 'Dreamer',
    label: 'Dreamer · Two characters',
    table: 'violet',
    step: 'dreamer',
    turn: { choices: ['owen'], view: 'answer', answer: ['juggler', 'pithag'] },
  },
  twins: {
    group: 'Introductions',
    label: 'Twins · Meet and see characters',
    table: 'violet',
    step: 'eviltwin',
  },
  minions: {
    group: 'Introductions',
    label: 'Minions · Meet the Demon',
    table: 'violet',
    step: 'minioninfo',
  },
  demon: {
    group: 'Introductions',
    label: 'Demon · Minions and bluffs',
    table: 'violet',
    step: 'demoninfo',
  },
  traveller: {
    group: 'Introductions',
    label: 'Evil Traveller · Demon only',
    table: 'trouble',
    step: 'travellerinfo',
  },
  newRole: {
    group: 'Introductions',
    label: 'New character and alignment',
    table: 'trouble',
    step: 'youare',
    special: { id: 'youare', kind: 'youare', characterId: 'imp', actorIds: ['ella'] },
  },
  madness: {
    group: 'Introductions',
    label: 'Cerenovus · You were chosen',
    table: 'violet',
    step: 'told',
    change: { Theo: 'cerenovus' },
    special: {
      id: 'madness',
      kind: 'told',
      characterId: 'cerenovus',
      shownCharacterId: 'snakecharmer',
      actorIds: ['nina'],
      message: 'Tomorrow, be mad that you are the Snake Charmer.',
    },
  },
  savant: {
    group: 'Day visits',
    label: 'Savant · Two statements',
    table: 'violet',
    step: 'savant',
    change: { Nina: 'savant' },
  },
  bluffs: { group: 'Day visits', label: 'Demon · Bluffs only', table: 'trouble', step: 'bluffs' },
  goal: { group: 'Day visits', label: 'Zenomancer · Private goal', table: 'trouble', step: 'goal' },
  clue: { group: 'Day visits', label: 'Zenomancer · True clue', table: 'trouble', step: 'clue' },
} satisfies Record<string, Scene>;
export type PlayerScene = keyof typeof playerExamples;
export const sceneIds = Object.keys(playerExamples) as PlayerScene[];
export function readPlayerScene(value: string | null) {
  if (value === 'tokens') return 'twins';
  return sceneIds.find((id) => id === value) ?? 'philosopher';
}

/** Build only a fictional night. No real game, runner, or decisions are written. */
export function playerExample(id: PlayerScene) {
  const scene: Scene = playerExamples[id];
  const night = scene.night ?? 1;
  const { script, roles, bluffs } = tables[scene.table];
  const seats: SeatSpec[] = cast.map((name, index) => [
    name,
    scene.change?.[name] ?? roles[index]!,
  ]);
  if (id === 'traveller') seats.push(['Ivy', 'bureaucrat', 'evil']);
  const laterSpy = scene.step === 'spy' && night > 1;
  if (laterSpy) seats.push(['Ivy', 'butler']);
  const stack = id === 'spyStack' ? 'maya' : id === 'spyOverflow' ? 'felix' : undefined;
  const shared = stack ?? 'owen';
  const effects: GameEvent[] = [];
  if (scene.step === 'spy')
    effects.push({
      type: 'ReminderAdded',
      reminderId: 'poison',
      playerId: stack ?? 'maya',
      sourceCharacterId: 'poisoner',
      sourcePlayerId: 'theo',
      label: 'Poisoned',
      expires: 'dusk',
    });
  if (laterSpy)
    effects.push(
      {
        type: 'ReminderAdded',
        reminderId: 'protect',
        playerId: shared,
        sourceCharacterId: 'monk',
        sourcePlayerId: 'isla',
        label: 'Safe',
        expires: 'dawn',
      },
      {
        type: 'ReminderAdded',
        reminderId: 'master',
        playerId: 'leo',
        sourceCharacterId: 'butler',
        sourcePlayerId: 'ivy',
        label: 'Master',
        expires: 'dusk',
      },
    );
  const state = replay([
    ...seatEvents(seats, script.id).map((e) =>
      e.type === 'PlayerSeated' ? { ...e, rosterId: e.name } : e,
    ),
    { type: 'StorytellerSet', name: 'Robin', rosterId: 'Robin' },
    { type: 'BluffsSet', characterIds: bluffs },
    ...(scene.table === 'violet'
      ? [{ type: 'TwinChosen', ownerId: 'felix', playerId: 'jade' } as const]
      : []),
    ...(scene.table === 'trouble'
      ? ([
          {
            type: 'StartingInfoSet',
            characterId: 'washerwoman',
            shownCharacterId: 'monk',
            playerIds: ['isla', laterSpy ? shared : 'theo'],
          },
          {
            type: 'StartingInfoSet',
            characterId: 'librarian',
            shownCharacterId: laterSpy ? 'butler' : null,
            playerIds: laterSpy ? ['ivy', shared] : [],
          },
          { type: 'RedHerringSet', playerId: stack ?? 'jade' },
        ] satisfies GameEvent[])
      : []),
    ...(scene.extra ?? []),
    ...until({ kind: 'night', night }),
    ...effects,
  ]);
  const step: NightStep | undefined =
    scene.group === 'Day visits'
      ? { id: scene.step, kind: 'storyteller', actorIds: [] }
      : (scene.special ??
        buildNightPlan(state, script, night).find(
          (s) => s.id === scene.step || s.kind === scene.step,
        ));
  if (!step) throw new Error('Missing example wake for ' + id);
  const actor = state.players[step.actorIds[0] ?? ''];
  const ctx =
    step.kind === 'character' && actor
      ? nightContext(state, night, actor, () => 'sample', step)
      : undefined;
  const runner: RunnerState = {
    gameId: state.id,
    night,
    stepId: step.id,
    stage: 'player',
    view: 'prompt',
    choices: [],
    answer: null,
    decisions: {},
    picked: null,
    declined: false,
    toldAbout: [],
    asking: null,
    ...scene.turn,
  };
  return { state, step, night, ctx, runner, behaviour: stepBehaviour(step, night) };
}
