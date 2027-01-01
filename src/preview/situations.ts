// Fictional tables only. Use the same rules and notices as the game without a game store.
import { getCharacter } from '../data/characters';
import { SECTS_AND_VIOLETS, BAD_MOON_RISING, TROUBLE_BREWING } from '../data/scripts';
import { buildGame, until, type SeatSpec } from '../engine/testing/builders';
import { asSeenBy } from '../engine/selectors/life';
import { seatedPlayers } from '../engine/selectors/players';
import { nightContext } from '../engine/night/brief';
import { fortuneteller } from '../engine/characters/tb/fortuneteller';
import { empath } from '../engine/characters/tb/empath';
import { canUseFibbin } from '../engine/characters/storyteller/fibbin';
import { knavesInstruction, knavesPair } from '../engine/characters/storyteller/knaves';
import type { GameEvent } from '../engine/model/events';
import { dayNotices } from '../engine/day/notices';
import { noteText } from '../engine/day/note';
import type { SeatReminder } from '../ui/components/SeatCircle';
import { remindersFor } from '../ui/components/grimoireSeat';
import { voteTargets } from '../engine/day/votes';
import { ferrymanOffer, butcherTurn, theBlock, ghostVoteUsed } from '../engine/day/nominations';
import { veteranSilenceMs } from '../engine/selectors/storyteller';
import { players, type Situations } from './sample';

const poison = (playerId: string, sourcePlayerId = 'theo'): GameEvent => ({
  type: 'ReminderAdded',
  reminderId: 'sample-poison',
  sourceCharacterId: 'poisoner',
  sourcePlayerId,
  playerId,
  label: 'Poisoned',
  expires: 'dusk',
});
const extras = (ids: string[]): GameEvent[] =>
  ids.map((characterId) => ({ type: 'StorytellerCharacterAdded', characterId }));
export const vortoxSheet = {
  ...TROUBLE_BREWING,
  id: 'preview-trouble-brewing-vortox',
  name: 'Trouble Brewing + Vortox',
  characterIds: [...TROUBLE_BREWING.characterIds, 'vortox'],
};
export const shabalothSheet = {
  ...TROUBLE_BREWING,
  id: 'preview-trouble-brewing-shabaloth',
  name: 'Trouble Brewing + Shabaloth',
  characterIds: [...TROUBLE_BREWING.characterIds, 'shabaloth'],
};
export const nightScript = (scene: Situations['night']) =>
  scene === 'shabaloth'
    ? shabalothSheet
    : scene === 'vortox' || scene === 'both'
      ? vortoxSheet
      : TROUBLE_BREWING;
export type Speaker = 'first' | 'second' | null;
export interface FortuneChoice {
  pair: string[];
  speaker: Speaker;
  answer: boolean | null;
}
export const freshChoice: FortuneChoice = { pair: [], speaker: null, answer: null };
export type Pass = 'choose' | 'return' | 'yes' | 'no';
export function readPass(params: URLSearchParams): Pass | null {
  const stage = params.get('finn');
  return stage === 'choose' || stage === 'return' || stage === 'yes' || stage === 'no'
    ? stage
    : null;
}

export function nightReading(
  scene: Situations['night'],
  poisoned: boolean,
  speaker: Speaker,
  useFibbin: boolean,
  targets: string[] = [],
  finnSpeaker: Speaker = null,
  deadMonk = false,
  log: GameEvent[] = [],
) {
  const vortox = scene === 'vortox' || scene === 'both';
  const knaves = scene === 'knaves' || scene === 'both';
  const spy = scene === 'spy';
  const seats: SeatSpec[] = [
    scene === 'drunk' ? ['Maya', 'drunk', 'empath'] : ['Maya', 'empath'],
    ['Theo', spy ? 'spy' : 'poisoner'],
    ['Isla', 'monk'],
    ['Ella', scene === 'shabaloth' ? 'shabaloth' : vortox ? 'vortox' : 'imp'],
    ['Finn', 'fortuneteller'],
    ['Zoe', 'undertaker'],
    ['Alex', 'butler'],
    ['Owen', spy ? 'poisoner' : 'spy'],
    ['Leo', 'investigator'],
    ['Nina', 'chef'],
    ['Felix', 'slayer'],
    ['Ivy', 'scarletwoman'],
    ['Jade', 'soldier'],
  ];
  if (spy || scene === 'drunk') seats.push(['Max', 'washerwoman']);
  seats.push(['Sam', spy ? 'recluse' : 'mayor']);
  const events: GameEvent[] = [
    { type: 'RedHerringSet', playerId: 'sam' },
    {
      type: 'StartingInfoSet',
      characterId: 'investigator',
      shownCharacterId: 'spy',
      playerIds: [spy ? 'theo' : 'owen', 'jade'],
    },
    ...extras(scene === 'tools' ? ['fiddler', 'zenomancer', 'hellslibrarian'] : []),
    ...extras(scene === 'fibbin' ? ['fibbin', 'deusexfiasco'] : []),
  ];
  if (spy || scene === 'drunk')
    events.push({
      type: 'StartingInfoSet',
      characterId: 'washerwoman',
      shownCharacterId: 'monk',
      playerIds: ['isla', 'jade'],
    });
  if (knaves)
    events.push(
      ...extras(['knaves']),
      { type: 'StorytellerSet', name: 'Robin', rosterId: null },
      { type: 'KnavesSet', name: 'Iris', rosterId: null, liar: 'second' },
    );
  if (deadMonk) events.push({ type: 'PlayerDied', playerId: 'isla', cause: 'other' });
  events.push(
    ...until({ kind: 'day', day: 1 }),
    { type: 'NominationsOpened' },
    { type: 'Executed', playerId: 'leo' },
    { type: 'NightStarted', night: 2 },
  );
  if (poisoned) events.push(poison('maya', spy ? 'owen' : 'theo'));
  const state = buildGame(seats, [...events, ...log]);
  const maya = state.players.maya!;
  const ctx = nightContext(state, 2, maya, () => 'sample');
  const instruction = knavesInstruction(state, speaker, ctx);
  const hosts = knavesPair(state);
  const available = canUseFibbin(state, maya);
  const effect = empath.night;
  if (!effect || effect.kind !== 'number') throw Error('Empath example needs a number');
  const result = effect.answer({
    ...ctx,
    knavesLie: instruction?.rule === 'lie',
    fibbin: available && useFibbin,
  });
  const fortune = fortuneteller.night;
  if (!fortune || fortune.kind !== 'choose') throw Error('Fortune Teller example needs choices');
  const ctxFinn = nightContext(state, 2, state.players.finn!, () => 'sample');
  const finnInstruction = knavesInstruction(state, finnSpeaker, ctxFinn);
  const circle = seatedPlayers(asSeenBy(state, 'finn')).map(({ id, name, alive }) => ({
    id,
    name,
    alive,
  }));
  const validPair =
    targets.length === 2 &&
    new Set(targets).size === 2 &&
    targets.every((id) => circle.some((p) => p.id === id));
  const check = validPair
    ? fortune.resolve({ ...ctxFinn, knavesLie: finnInstruction?.rule === 'lie' }, targets, {})
    : null;
  return {
    state,
    impaired: !ctx.trueInfo && scene !== 'drunk',
    circle,
    check,
    finnInstruction,
    result,
    hosts,
    instruction,
    available,
    script: nightScript(scene),
    neighbours: effect.highlights!(ctx).map((h) => state.players[h.playerId]!),
  };
}

const dayRules: Record<Situations['day'], string[]> = {
  current: [],
  virgin: [],
  poisonedSlayer: [],
  spentSlayer: [],
  heir: [],
  busy: [
    'duchess',
    'deusexfiasco',
    'doomsayer',
    'ventriloquist',
    'zenomancer',
    'hellslibrarian',
    'fibbin',
    'fiddler',
    'buddhist',
  ],
  buddhist: ['buddhist'],
  cue: ['buddhist'],
  voudon: [],
  butcher: [],
  tie: [],
  violets: [],
  moon: [],
  final: ['ferryman'],
};
export function dayScript(scene: Situations['day']) {
  if (scene === 'violets' || scene === 'tie') return SECTS_AND_VIOLETS;
  if (scene === 'moon') return BAD_MOON_RISING;
  return TROUBLE_BREWING;
}
function markHint(mark: SeatReminder, role: string | null) {
  if (mark.key === 'red-herring') return 'Registers as a Demon to the Fortune Teller.';
  if (mark.iconOnly) return getCharacter(mark.characterId).name;
  if (mark.key === 'use:virgin') {
    return mark.label === 'Spent'
      ? 'The first nomination has already happened.'
      : 'Record the first nomination in Things to watch when nominations open.';
  }
  if (mark.key === 'use:slayer') {
    if (mark.label === 'Spent') return 'Already took their shot.';
    if (mark.label === 'Shot left') return 'Shooting now spends the shot without killing anyone.';
    return 'Can still take a shot today.';
  }
  if (mark.characterId === 'poisoner') {
    return role === 'soldier'
      ? 'The Soldier’s protection is off until dusk.'
      : 'Poisoned until dusk.';
  }
  return '';
}

export function dayTable(
  scene: Situations['day'],
  nominations: boolean,
  changes: GameEvent[] = [],
) {
  const script = dayScript(scene);
  const day = script === TROUBLE_BREWING ? 2 : 1;
  const rules = dayRules[scene];
  const final = scene === 'final';

  const roles =
    script === SECTS_AND_VIOLETS
      ? [
          'savant',
          'witch',
          'juggler',
          'clockmaker',
          'nodashii',
          'flowergirl',
          'towncrier',
          'cerenovus',
          'oracle',
          'dreamer',
        ]
      : script === BAD_MOON_RISING
        ? [
            'gossip',
            'assassin',
            'gambler',
            'grandmother',
            'shabaloth',
            'fool',
            'minstrel',
            'devilsadvocate',
            'exorcist',
            'chambermaid',
          ]
        : null;
  const seated = players.map((p, i) => ({
    ...p,
    role: roles?.[i] ?? p.role,
    dead: roles ? false : final ? !['Maya', 'Ella', 'Sam'].includes(p.name) : !!p.dead,
  }));
  const poisonedSlayer = scene === 'poisonedSlayer' || scene === 'spentSlayer';
  if (scene === 'busy' || poisonedSlayer) {
    seated[2]!.role = 'virgin';
    seated[9]!.role = 'fortuneteller';
  }
  if (scene === 'virgin') {
    seated[1]!.role = 'baron';
    seated[2]!.role = 'virgin';
    seated[6]!.role = 'butler';
    seated[9]!.role = 'saint';
  }
  if (scene === 'heir') seated[7]!.role = 'scarletwoman';
  if (scene === 'voudon' || scene === 'butcher') {
    seated[7]!.role = scene;
    seated[8]!.role = 'saint';
    seated[2]!.role = 'recluse';
  }
  const events: GameEvent[] = [...extras(rules), ...until({ kind: 'day', day: 1 })];
  for (const p of seated)
    if (p.dead) events.push({ type: 'PlayerDied', playerId: p.name.toLowerCase(), cause: 'other' });
  if (final)
    for (const playerId of ['leo', 'theo', 'nina'])
      events.push({ type: 'DeadVoteSet', playerId, spent: true });
  if (day === 2) {
    if (!final && scene !== 'voudon')
      events.push({ type: 'DeadVoteSet', playerId: 'leo', spent: true });
    events.push({ type: 'NightStarted', night: 2 });
    if (!final && scene !== 'virgin') events.push(poison(poisonedSlayer ? 'felix' : 'jade'));
    if (scene === 'busy' || poisonedSlayer)
      events.push(
        { type: 'RedHerringSet', playerId: 'felix' },
        {
          type: 'StartingInfoSet',
          characterId: 'investigator',
          shownCharacterId: 'spy',
          playerIds: ['owen', 'jade'],
        },
      );
    events.push({ type: 'DawnReached', night: 2 });
    if (scene === 'spentSlayer')
      events.push({
        type: 'ReminderAdded',
        reminderId: 'felix-shot',
        playerId: 'felix',
        sourceCharacterId: 'slayer',
        sourcePlayerId: null,
        label: 'No Ability',
        expires: 'never',
      });
  }
  if (scene === 'violets')
    events.push({
      type: 'ReminderAdded',
      reminderId: 'curse',
      playerId: 'sam',
      sourcePlayerId: 'theo',
      sourceCharacterId: 'witch',
      label: 'Cursed',
      expires: 'dusk',
    });
  if (nominations || scene === 'tie' || scene === 'butcher')
    events.push({ type: 'NominationsOpened' });
  if (scene === 'butcher') {
    events.push({ type: 'Executed', playerId: 'isla' });
    seated[2]!.dead = true;
  }
  if (scene === 'tie') {
    for (const [nominatorId, nomineeId] of [
      ['isla', 'theo'],
      ['owen', 'sam'],
    ] as const) {
      events.push({ type: 'NominationMade', nominationId: nomineeId, nominatorId, nomineeId });
      for (const voterId of ['maya', 'theo', 'isla', 'ella', 'leo'])
        events.push({
          type: 'VoteRecorded',
          nominationId: nomineeId,
          voterId,
          voted: true,
          fixedRound: true,
        });
    }
  }
  if (!nominations && (scene === 'tie' || scene === 'butcher'))
    events.push({ type: 'NominationsClosed' });
  const state = buildGame(
    seated.map((p): SeatSpec =>
      p.role === 'voudon' || p.role === 'butcher' ? [p.name, p.role, 'good'] : [p.name, p.role],
    ),
    [...events, ...changes],
    script.id,
  );
  const seats = seatedPlayers(state).map((p) => ({
    name: p.name,
    id: p.id,
    role: p.characterId!,
    dead: !p.alive,
  }));
  const block = theBlock(state, day);
  const ferryman = ferrymanOffer(state);
  const notes = state.phase.kind === 'day' && !state.result ? dayNotices(state) : [];
  const marks = seatedPlayers(state).flatMap((p) =>
    remindersFor(p, state).map((r) => ({
      key: r.key,
      name: p.name,
      icon: r.characterId,
      label: r.label,
      text: markHint(r, p.characterId),
    })),
  );
  return {
    state,
    marks,
    seats,
    day,
    script,
    spent: seats.flatMap((p, i) => (p.dead && ghostVoteUsed(state, p.id) ? [i] : [])),
    rules: state.storytellerCharacters,
    butcher: butcherTurn(state)?.player.name,
    block,
    targets: voteTargets(state, block),
    silence: veteranSilenceMs(state) / 1000,
    returning: ferryman?.prompt ? ferryman.ids.map((id) => state.players[id]!.name) : [],
    notices: notes.map((n) => ({
      act: n.act,
      mark: n.mark,
      parts: n.parts,
      icon: n.characterId,
      text: noteText(n.parts, state),
    })),
  };
}
