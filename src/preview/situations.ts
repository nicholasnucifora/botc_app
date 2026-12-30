// Fictional tables only. Use the same rules and notices as the game without a game store.
import { TROUBLE_BREWING } from '../data/scripts';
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
import { remindersFor } from '../ui/components/grimoireSeat';
import { voteTargets } from '../engine/day/votes';
import { ferrymanOffer, butcherTurn } from '../engine/day/nominations';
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
  name: 'Trouble Brewing + Vortox',
  characterIds: [...TROUBLE_BREWING.characterIds, 'vortox'],
};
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
) {
  const vortox = scene === 'vortox' || scene === 'both';
  const knaves = scene === 'knaves' || scene === 'both';
  const spy = scene === 'spy';
  const seats: SeatSpec[] = [
    scene === 'drunk' ? ['Maya', 'drunk', 'empath'] : ['Maya', 'empath'],
    ['Theo', spy ? 'spy' : 'poisoner'],
    ['Isla', 'monk'],
    ['Ella', vortox ? 'vortox' : 'imp'],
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
    ...extras(scene === 'fibbin' ? ['fibbin', 'deusexfiasco'] : []),
  ];
  if (knaves)
    events.push(
      ...extras(['knaves']),
      { type: 'StorytellerSet', name: 'Robin', rosterId: null },
      { type: 'KnavesSet', name: 'Iris', rosterId: null, liar: 'second' },
    );
  if (deadMonk) events.push({ type: 'PlayerDied', playerId: 'isla', cause: 'other' });
  events.push(...until({ kind: 'night', night: 2 }));
  if (poisoned) events.push(poison('maya', spy ? 'owen' : 'theo'));
  const state = buildGame(seats, events);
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
    circle,
    check,
    finnInstruction,
    result,
    hosts,
    instruction,
    available,
    script: vortox ? vortoxSheet : TROUBLE_BREWING,
    neighbours: [state.players.sam!, state.players.theo!],
  };
}

const dayRules: Record<Situations['day'], string[]> = {
  current: [],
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
  final: ['ferryman'],
};
export function dayTable(scene: Situations['day'], nominations: boolean) {
  const rules = dayRules[scene];
  const final = scene === 'final';
  const seats = players.map((p) => ({
    ...p,
    dead: final ? !['Maya', 'Ella', 'Sam'].includes(p.name) : !!p.dead,
  }));
  if (scene === 'busy') {
    seats[2]!.role = 'virgin';
    seats[9]!.role = 'fortuneteller';
  }
  if (scene === 'heir') seats[7]!.role = 'scarletwoman';
  if (scene === 'voudon' || scene === 'butcher') {
    seats[7]!.role = scene;
    seats[8]!.role = 'saint';
    seats[2]!.role = 'recluse';
  }
  const events: GameEvent[] = [...extras(rules), ...until({ kind: 'day', day: 1 })];
  for (const p of seats)
    if (p.dead) events.push({ type: 'PlayerDied', playerId: p.name.toLowerCase(), cause: 'other' });
  if (final)
    for (const playerId of ['leo', 'theo', 'nina'])
      events.push({ type: 'DeadVoteSet', playerId, spent: true });
  events.push({ type: 'NightStarted', night: 2 });
  if (!final) events.push(poison('jade'));
  if (scene === 'busy') events.push({ type: 'RedHerringSet', playerId: 'felix' });
  events.push({ type: 'DawnReached', night: 2 });
  if (nominations) events.push({ type: 'NominationsOpened' });
  if (scene === 'butcher' && nominations) {
    events.push({ type: 'Executed', playerId: 'isla' });
    seats[2]!.dead = true;
  }
  const state = buildGame(
    seats.map((p): SeatSpec =>
      p.role === 'voudon' || p.role === 'butcher' ? [p.name, p.role, 'good'] : [p.name, p.role],
    ),
    events,
  );
  const block = scene === 'tie' ? { nomineeId: null, votes: 5 } : null;
  const ferryman = ferrymanOffer(state);
  const notes = dayNotices(state);
  const marks = Object.values(state.players).flatMap((p) =>
    remindersFor(p, state).map((r) => ({
      name: p.name,
      icon: r.characterId!,
      label: r.label,
      text:
        r.characterId === 'poisoner'
          ? 'The Soldier’s protection is off until dusk.'
          : 'Registers as a Demon to the Fortune Teller.',
    })),
  );
  const shot = notes.find((n) => n.act?.kind === 'slayer')?.act?.actorId;
  if (shot)
    marks.unshift({
      name: state.players[shot]!.name,
      icon: 'slayer',
      label: 'Shot ready',
      text: 'Can still take a shot today.',
    });
  return {
    state,
    marks,
    seats,
    rules,
    butcher: butcherTurn(state)?.player.name,
    block,
    targets: voteTargets(state, block),
    silence: veteranSilenceMs(state) / 1000,
    returning: ferryman?.prompt ? ferryman.ids.map((id) => state.players[id]!.name) : [],
    notices: notes.map((n) => ({
      parts: n.parts,
      icon: n.characterId,
      text: noteText(n.parts, state),
    })),
  };
}
