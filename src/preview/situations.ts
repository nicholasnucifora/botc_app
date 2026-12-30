// Fictional tables only. Use the same rules and notices as the game without a game store.
import { TROUBLE_BREWING } from '../data/scripts';
import { buildGame, until, type SeatSpec } from '../engine/testing/builders';
import { nightContext } from '../engine/night/brief';
import { fortuneteller } from '../engine/characters/tb/fortuneteller';
import { empath } from '../engine/characters/tb/empath';
import { canUseFibbin } from '../engine/characters/storyteller/fibbin';
import { knavesInstruction, knavesPair } from '../engine/characters/storyteller/knaves';
import type { GameEvent } from '../engine/model/events';
import { dayNotices } from '../engine/day/notices';
import { noteText } from '../engine/day/note';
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
export function nightReading(
  scene: Situations['night'],
  poisoned: boolean,
  speaker: Speaker,
  useFibbin: boolean,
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
  const check = fortune.resolve(
    nightContext(state, 2, state.players.finn!, () => 'sample'),
    ['maya', 'sam'],
    {},
  );
  return {
    check,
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
  if (scene === 'busy') seats[2]!.role = 'virgin';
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
  return {
    seats,
    rules,
    butcher: butcherTurn(state)?.player.name,
    block,
    targets: voteTargets(state, block),
    silence: veteranSilenceMs(state) / 1000,
    returning: ferryman?.prompt ? ferryman.ids.map((id) => state.players[id]!.name) : [],
    notices: dayNotices(state).map((n) => ({
      icon: n.characterId,
      text: noteText(n.parts, state),
    })),
  };
}
