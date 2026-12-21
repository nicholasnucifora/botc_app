import { announceAmigo } from '../../day/gnome';
import { matronPlan } from '../../day/matron';
import { abilityStatus, hasAbility } from '../../selectors/status';
import * as scripts from '../../../data/scripts';
import { getCharacter, TRAVELLERS } from '../../../data/characters';
import { describe, expect, it, vi } from 'vitest';

import { dayActors, proposeDayAction } from '../../day/actions';
import {
  voteWeight,
  canNominate,
  butcherTurn,
  bishopOwed,
  beggarTokens,
  exileThreshold,
  tracksNominations,
  canBeNominated,
  canVote,
  deadVoteToken,
  deadVoteChange,
  theBlock,
  voteCount,
} from '../../day/nominations';
import { dayNotices } from '../../day/notices';
import type { GameEvent } from '../../model/events';
import type { GameState } from '../../model/state';
import { buildNightPlan, evilTeam } from '../../night/plan';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { characterModule } from '../registry';
import { nightContext } from '../../night/brief';
import { choiceDecisions, resolveChoice } from '../../night/choice';

let seq = 0;
const id = () => String(++seq);
const dawn = until({ kind: 'day', day: 1 });
const open = { type: 'NominationsOpened' } as const;
const died = (playerId: string): GameEvent => ({ type: 'PlayerDied', playerId, cause: 'other' });
const base: SeatSpec[] = [
  ['Anna', 'empath'],
  ['Ben', 'chef'],
  ['Cara', 'monk'],
  ['Dan', 'poisoner'],
  ['Eve', 'imp'],
];
const game = (role: string, events: GameEvent[] = [], script = 'trouble-brewing') =>
  buildGame([...base, ['Vic', role, 'good']], [...dawn, ...events], script);
const nom = (nominationId = 'a'): GameEvent => ({
  type: 'NominationMade',
  nominationId,
  nominatorId: 'anna',
  nomineeId: 'ben',
});
const vote = (voterId: string, nominationId = 'a', voted = true): GameEvent => ({
  type: 'VoteRecorded',
  nominationId,
  voterId,
  voted,
});
const poison = (playerId = 'vic'): GameEvent => ({
  type: 'ReminderAdded',
  playerId,
  sourceCharacterId: 'poisoner',
  sourcePlayerId: 'dan',
  reminderId: id(),
  label: 'Poisoned',
  expires: 'dusk',
});
const exile = { type: 'Exiled', playerId: 'vic' } as const;
const act = (
  state: GameState,
  kind: 'gangster' | 'beggar',
  playerId = 'vic',
  answers: Record<string, string> = {},
) => proposeDayAction(state, { kind, actorId: 'vic', playerId }, answers, id);

it.each(['trouble-brewing', 'bad-moon-rising', 'sects-and-violets'])(
  'tracks dead votes separately from a full tally on %s',
  (script) => {
    const dead = game('beggar', [died('cara')], script);
    // The Storyteller can correct a token during discussion without starting nominations.
    expect(deadVoteChange(dead, 'cara')?.spent).toBe(true);
    const ready = apply(dead, open);
    expect(deadVoteToken(ready, 'anna')).toBeNull();
    expect(deadVoteChange(ready, 'anna')).toBeNull();
    expect(deadVoteToken(ready, 'cara')).toBe('available');
    const spent = apply(ready, deadVoteChange(ready, 'cara')!);
    expect(canVote(spent, null, 'cara')).toBe(false);
    expect(act(spent, 'beggar', 'cara').blocked).toBeTruthy();
    expect(spent.nominations).toEqual([]);
    const later = apply(
      spent,
      { type: 'NightStarted', night: 2 },
      { type: 'DawnReached', night: 2 },
      open,
    );
    expect(deadVoteToken(later, 'cara')).toBe('manual');
    expect(canVote(apply(later, deadVoteChange(later, 'cara')!), null, 'cara')).toBe(true);
    for (const revive of [
      { type: 'PlayerRevived' },
      { type: 'PlayerResurrected', cause: 'professor' },
    ] as const) {
      const alive = apply(later, { ...revive, playerId: 'cara' });
      expect(deadVoteToken(alive, 'cara')).toBeNull();
      expect(deadVoteToken(apply(alive, died('cara')), 'cara')).toBe('available');
    }
  },
);

it('respects a counted hand, a gift, a free vote and an apparent death', () => {
  const dead = game('beggar', [open, died('cara'), nom()]);
  const counted = apply(dead, vote('cara'));
  expect(deadVoteChange(counted, 'cara')).toBeNull();
  expect(deadVoteToken(counted, 'cara')).toBe('counted');
  expect(deadVoteToken(apply(counted, vote('cara', 'a', false)), 'cara')).toBe('available');
  expect(
    deadVoteToken(apply(counted, { type: 'NominationRemoved', nominationId: 'a' }), 'cara'),
  ).toBe('available');
  const gift = apply(dead, ...act(dead, 'beggar', 'cara').events);
  expect(deadVoteToken(gift, 'cara')).toBe('given');
  expect(deadVoteChange(gift, 'cara')).toBeNull();
  const free = game('voudon', [open, died('cara'), nom(), vote('cara')]);
  expect(deadVoteChange(free, 'cara')).toBeNull();
  expect(deadVoteToken(free, 'cara')).toBe('available');
  expect(deadVoteChange(apply(free, exile), 'cara')).toBeTruthy();
  expect(deadVoteChange(apply(free, exile), 'vic')).toBeTruthy();
  const seeming = buildGame(
    [['Zo', 'zombuul']],
    [...dawn, open, { type: 'PlayerSeemedToDie', playerId: 'zo', cause: 'execution' }],
    'bad-moon-rising',
  );
  expect(deadVoteToken(seeming, 'zo')).toBe('available');
  expect(canVote(apply(seeming, deadVoteChange(seeming, 'zo')!), null, 'zo')).toBe(false);
  expect(
    deadVoteToken(
      game('butcher', [open, { type: 'PlayerDied', playerId: 'anna', cause: 'left' }]),
      'anna',
    ),
  ).toBeNull();
});

it('the Beggar cannot vote until a dead player gives up their token', () => {
  const state = game('beggar', [died('cara'), open, nom()], 'sects-and-violets');
  expect(canVote(state, state.nominations[0]!, 'vic')).toBe(false);
  expect(act(state, 'beggar', 'anna').blocked).toBeTruthy();
  const donated = apply(state, ...act(state, 'beggar', 'cara').events);
  expect(canVote(donated, null, 'vic')).toBe(true);
  expect(canVote(donated, null, 'cara')).toBe(false);
  expect(act(donated, 'beggar', 'cara').blocked).toBeTruthy();
  const voted = apply(donated, vote('vic'));
  expect(canVote(voted, null, 'vic')).toBe(false);
  expect(canVote(apply(voted, vote('vic', 'a', false)), null, 'vic')).toBe(true);
  expect(canVote(apply(voted, { type: 'NominationRemoved', nominationId: 'a' }), null, 'vic')).toBe(
    true,
  );
});

it('a Gangster needs agreement and gets a choice if both neighbours agree', () => {
  const state = game('gangster', [died('anna')]);
  expect(dayNotices(state).find((n) => n.characterId === 'gangster')?.act).toBeDefined();
  const both = { left: 'yes', right: 'yes' };
  expect(
    act(state, 'gangster', 'vic', both)
      .decisions.at(-1)
      ?.options.map((o) => o.value),
  ).toEqual(['eve', 'ben']);
  const result = act(state, 'gangster', 'vic', { ...both, target: 'ben' });
  const after = apply(state, ...result.events);
  expect(after.players.ben?.alive).toBe(false);
  expect(act(after, 'gangster').blocked).toBeTruthy();
});

it.each([
  ['bureaucrat', '3 Votes', 3],
  ['thief', 'Negative Vote', -1],
] as const)(
  '%s changes future hands, never rewrites an earlier tally on exile',
  (role, label, weight) => {
    const before = game(role, [
      {
        type: 'ReminderAdded',
        playerId: 'anna',
        sourceCharacterId: role,
        sourcePlayerId: 'vic',
        label,
        reminderId: id(),
        expires: 'dusk',
      },
      open,
      nom(),
      vote('anna'),
    ]);
    const after = apply(before, exile, nom('b'), vote('anna', 'b'));
    expect(voteCount(after, after.nominations[0]!)).toBe(weight);
    expect(voteCount(after, after.nominations[1]!)).toBe(1);
    expect(theBlock(after, 1)?.votes).toBe(weight === 3 ? 3 : undefined);
  },
);

it('a poisoned Harlot cannot ask the target, learn their role or kill either player', () => {
  const state = apply(game('harlot'), { type: 'NightStarted', night: 2 }, poison());
  const ctx = nightContext(state, 2, state.players.vic!, id);
  const b = characterModule('harlot').night;
  if (b?.kind !== 'choose') throw Error('no Harlot choice');
  expect(choiceDecisions(ctx, b, ['anna'], {}, null)).toEqual([]);
  const result = resolveChoice(ctx, b, ['anna'], { agree: 'yes', die: 'yes' }, null);
  expect(result.events).toEqual([]);
  expect(result.character).toBeUndefined();
});

it('someone who left cannot vote even under a Voudon', () => {
  const state = game('voudon', [{ type: 'PlayerDied', playerId: 'ben', cause: 'left' }, open]);
  expect(canVote(state, null, 'ben')).toBe(false);
});

const mixed = scripts.parseScript('mixed', [
  { id: '_meta', name: 'Mixed table' },
  'flowergirl',
  'empath',
  'sailor',
  'witch',
  'imp',
]);
const sheets = [...scripts.SCRIPT_LISTINGS.flatMap((l) => (l.script ? [l.script] : [])), mixed];
const first = ['barista', 'apprentice', 'thief', 'bureaucrat'];
const later = [...first, 'harlot', 'bonecollector', 'cacklejack'];
describe.each(sheets)('$name', (script) => {
  it.each(TRAVELLERS)('$name on arrival, night one, subsequent nights and exile', (role) => {
    const lookup = scripts.getScript;
    const stub = vi
      .spyOn(scripts, 'getScript')
      .mockImplementation((key) => (key === mixed.id ? mixed : lookup(key)));
    try {
      const team = (name: string) =>
        script.characterIds.filter((c) => getCharacter(c).team === name);
      const seats: SeatSpec[] = [
        ...team('townsfolk')
          .slice(0, 3)
          .map((c, i): SeatSpec => ['Town' + i, c]),
        ['Minion', team('minion')[0]!],
        ['Demon', team('demon')[0]!],
        ['Vic', role.id, 'evil'],
      ];
      const night = buildGame(seats, until({ kind: 'night', night: 1 }), script.id);
      const plan = buildNightPlan(night, script, 1);
      const hasTurn = (state: GameState, n: number) =>
        buildNightPlan(state, script, n).some(
          (s) => s.characterId === role.id && s.actorIds.includes('vic'),
        );
      expect(plan.find((s) => s.kind === 'travellerinfo')?.actorIds).toEqual(['vic']);
      expect(evilTeam(night).minions.map((p) => p.id)).toEqual(['minion']);
      expect(hasTurn(night, 1)).toBe(first.includes(role.id));
      const day = buildGame(seats, [...dawn, open], script.id);
      expect(tracksNominations(day)).toBe(
        script.characterIds.some((c) => c === 'towncrier' || c === 'flowergirl'),
      );
      expect(dayActors(day).travellers.map((p) => p.id)).toEqual(['vic']);
      expect(canBeNominated(day, 'vic', 1)).toBe(false);
      expect(
        proposeDayAction(day, { kind: 'execute', playerId: 'vic' }, {}, id).blocked,
      ).toBeTruthy();
      const next = { type: 'NightStarted', night: 2 } as const;
      expect(hasTurn(apply(day, next), 2)).toBe(later.includes(role.id));
      const arrival = buildGame(
        seats.slice(0, -1),
        [
          ...dawn,
          { type: 'PlayerSeated', playerId: 'vic', name: 'Vic', seatIndex: 2 },
          { type: 'CharacterAssigned', playerId: 'vic', characterId: role.id },
          { type: 'TravellerAlignmentSet', playerId: 'vic', alignment: 'good' },
          open,
        ],
        script.id,
      );
      tryAbility(arrival, role.id);
      expect(evilTeam(arrival).evilTravellers).toEqual([]);
      expect(hasTurn(apply(arrival, next), 2)).toBe(later.includes(role.id));
      const gone = apply(
        arrival,
        ...proposeDayAction(arrival, { kind: 'leave', playerId: 'vic' }, {}, id).events,
      );
      expect(gone.seating).not.toContain('vic');
      expect(canVote(gone, null, 'vic')).toBe(false);
      expect(hasTurn(apply(gone, next), 2)).toBe(false);
      const out = apply(day, exile);
      expect(dayActors(out).travellers).toEqual([]);
      expect(dayNotices(out).some((n) => n.characterId === role.id)).toBe(false);
      expect(hasTurn(apply(out, next), 2)).toBe(false);
      expect(canVote(out, null, 'vic')).toBe(true);
    } finally {
      stub.mockRestore();
    }
  });
});

it('the Beggar spends one token per hand and loses the rest on death, with a fresh ghost vote', () => {
  let s = game('beggar', [died('anna'), died('ben'), open]);
  for (const donor of ['anna', 'ben']) s = apply(s, ...act(s, 'beggar', donor).events);
  expect(beggarTokens(s, 'vic')).toBe(2);
  const spend = dayNotices(s).find((n) => n.characterId === 'beggar')!.mark!;
  const voted = apply(s, ...spend.events(id));
  expect(beggarTokens(voted, 'vic')).toBe(1);
  const dead = apply(voted, exile);
  expect(beggarTokens(dead, 'vic')).toBe(0);
  expect(canVote(dead, null, 'vic')).toBe(true);
  expect(canVote(dead, null, 'ben')).toBe(false);
  const back = apply(
    dead,
    { type: 'PlayerResurrected', playerId: 'ben', cause: 'professor' },
    died('ben'),
  );
  expect(canVote(back, null, 'ben')).toBe(true);
});

it('a Gangster gets one attempt regardless of agreement or impairment, refreshed at dusk', () => {
  for (const s of [game('gangster'), game('gangster', [poison()])]) {
    const used = apply(
      s,
      ...act(s, 'gangster', 'vic', { left: 'no', right: s.reminders.length ? 'yes' : 'no' }).events,
    );
    expect(used.deaths).toHaveLength(0);
    expect(act(used, 'gangster').blocked).toBeTruthy();
    const fresh = apply(
      used,
      { type: 'NightStarted', night: 2 },
      { type: 'DawnReached', night: 2 },
    );
    expect(act(fresh, 'gangster').decisions).toHaveLength(2);
  }
});

it('exile counts dead players but excludes absentees and the funny Deviant survives on the record', () => {
  const s = game('deviant', [
    died('anna'),
    died('ben'),
    { type: 'PlayerDied', playerId: 'cara', cause: 'left' },
  ]);
  expect(exileThreshold(s)).toBe(3);
  const p = proposeDayAction(
    s,
    { kind: 'exile', playerId: 'vic' },
    { support: 'yes', funny: 'yes' },
    id,
  );
  expect(p.events).toEqual([{ ...exile, survived: true }]);
  expect(apply(s, ...p.events).players.vic!.alive).toBe(true);
});

const gift = (playerId: string): GameEvent => ({
  type: 'ReminderAdded',
  playerId,
  sourceCharacterId: 'barista',
  sourcePlayerId: 'vic',
  label: 'Sober & Healthy',
  expires: 'dusk',
  reminderId: id(),
});
it('Barista truth stops the red herring and Recluse from being shown as Demons', () => {
  const s = buildGame(
    [
      ['Anna', 'fortuneteller'],
      ['Ben', 'recluse'],
      ['Cara', 'mayor'],
      ['Dan', 'imp'],
      ['Vic', 'barista', 'good'],
    ],
    [
      { type: 'RedHerringSet', playerId: 'cara' },
      ...until({ kind: 'night', night: 1 }),
      gift('anna'),
    ],
  );
  const ctx = nightContext(s, 1, s.players.anna!, id);
  const b = characterModule('fortuneteller').night;
  if (b?.kind !== 'choose') throw Error('no Fortune Teller');
  expect(ctx.trueInfo).toBe(true);
  expect(resolveChoice(ctx, b, ['ben', 'cara'], {}, null).yesNo).toEqual({
    truth: false,
    options: [],
  });
});

it('the Scapegoat can substitute for a Townsfolk executed by the Virgin', () => {
  const s = buildGame(
    [['Virgin', 'virgin'], ...base, ['Vic', 'scapegoat', 'good']],
    [...dawn, open],
  );
  const action = { kind: 'virgin', virginId: 'virgin', nominatorId: 'ben' } as const;
  expect(proposeDayAction(s, action, {}, id).decisions[0]?.id).toBe('scapegoat');
  const after = apply(s, ...proposeDayAction(s, action, { scapegoat: 'yes' }, id).events);
  expect(after.executions[0]?.playerId).toBe('vic');
  expect(after.players.ben!.alive).toBe(true);
});
it('Barista protection lets a Thief choose the Goon without getting drunk', () => {
  const s = buildGame(
    [
      ['Anna', 'thief', 'evil'],
      ['Ben', 'goon'],
      ['Vic', 'barista', 'good'],
    ],
    [...until({ kind: 'night', night: 1 }), gift('anna')],
  );
  const b = characterModule('thief').night;
  if (b?.kind !== 'choose') throw Error('no Thief');
  const outcome = resolveChoice(nightContext(s, 1, s.players.anna!, id), b, ['ben'], {}, null);
  expect(outcome.events).toContainEqual(
    expect.objectContaining({ type: 'AlignmentChanged', playerId: 'ben', alignment: 'evil' }),
  );
  expect(outcome.events).toContainEqual(expect.objectContaining({ label: 'Negative Vote' }));
});
it.each(['thief', 'bureaucrat'])('a doubled %s names both affected players', (role) => {
  const s = game(role, [
    open,
    ...['anna', 'ben'].map((playerId): GameEvent => ({
      type: 'ReminderAdded',
      playerId,
      sourcePlayerId: 'vic',
      sourceCharacterId: role,
      label: role === 'thief' ? 'Negative Vote' : '3 Votes',
      reminderId: id(),
      expires: 'dusk',
    })),
  ]);
  expect(dayNotices(s).filter((n) => n.characterId === role)).toHaveLength(2);
});

it('failed exile uses only that Traveller’s call today and never spends ghost votes', () => {
  const s = buildGame(
    [...base, ['Vic', 'judge', 'evil'], ['Ken', 'beggar', 'good']],
    [...dawn, died('ben')],
  );
  expect(exileThreshold(s)).toBe(4);
  const call = (state: GameState, playerId = 'vic') =>
    proposeDayAction(state, { kind: 'exile', playerId }, { support: 'no' }, id);
  const after = apply(s, ...call(s).events);
  expect(after.players.vic!.alive).toBe(true);
  expect(call(after).blocked).toBeTruthy();
  expect(call(after, 'ken').blocked).toBeFalsy();
  expect(canVote(after, null, 'ben')).toBe(true);
  expect(call(apply(after, ...until({ kind: 'day', day: 2 }).slice(2))).blocked).toBeFalsy();
});
it.each([false, true])(
  'a Traveller can leave, even after exile, without a second death or lingering seat',
  (dead) => {
    const s = game('barista', dead ? [exile] : []);
    const after = apply(
      s,
      ...proposeDayAction(s, { kind: 'leave', playerId: 'vic' }, {}, id).events,
    );
    expect(after.seating).toHaveLength(5);
    expect(after.deaths).toHaveLength(s.deaths.length);
    expect(after.players.vic!.name).toBe('Vic');
    expect(canVote(after, null, 'vic')).toBe(false);
  },
);

it('a living Bishop needs the opposite side before dusk and a curse cannot kill the stand-in', () => {
  const s = game('bishop', [
    open,
    {
      type: 'ReminderAdded',
      playerId: 'vic',
      sourceCharacterId: 'witch',
      sourcePlayerId: null,
      reminderId: id(),
      label: 'Cursed',
      expires: 'dusk',
    },
  ]);
  expect(bishopOwed(s)).toBe('evil');
  expect(proposeDayAction(s, { kind: 'witch', playerId: 'vic' }, {}, id).blocked).toBeTruthy();
  expect(bishopOwed(apply(s, exile))).toBeUndefined();
  expect(bishopOwed(apply(s, poison()))).toBeUndefined();
  const mark = dayNotices(s).find((n) => n.characterId === 'bishop')!.mark!;
  expect(bishopOwed(apply(s, ...mark.events(id)))).toBeUndefined();
});
it('a Bone Collector can restore the Voudon while dead, until the source is gone', () => {
  const s = buildGame(
    [...base, ['Vic', 'voudon', 'evil'], ['Bo', 'bonecollector', 'good']],
    [...dawn, exile, { type: 'NightStarted', night: 2 }],
  );
  const b = characterModule('bonecollector').night;
  if (b?.kind !== 'choose') throw Error('no Bone Collector');
  const events = resolveChoice(nightContext(s, 2, s.players.bo!, id), b, ['vic'], {}, null).events;
  const day = apply(s, ...events, { type: 'DawnReached', night: 2 }, open);
  expect(canVote(day, null, 'anna')).toBe(false);
  expect(canVote(apply(day, died('bo')), null, 'anna')).toBe(true);
});

it('a second Barista made by the Cacklejack has a separate private message for their own choice', () => {
  const s = buildGame(
    [...base, ['Vic', 'barista', 'good'], ['Pat', 'judge', 'evil']],
    [
      ...until({ kind: 'night', night: 2 }),
      { type: 'CharacterChanged', playerId: 'pat', characterId: 'barista', cause: 'cacklejack' },
      gift('anna'),
      {
        type: 'ReminderAdded',
        sourceCharacterId: 'barista',
        sourcePlayerId: 'pat',
        playerId: 'ben',
        label: 'Acts Twice',
        expires: 'dusk',
        reminderId: id(),
      },
    ],
  );
  const plan = buildNightPlan(s, scripts.TROUBLE_BREWING, 2);
  const told = plan.filter((step) => step.kind === 'told' && step.characterId === 'barista');
  expect(told.map((t) => t.actorIds)).toEqual([['anna'], ['ben']]);
  expect(told[1]?.message).toContain('twice');
  expect(plan[plan.indexOf(told[1]!) - 1]?.actorIds).toEqual(['pat']);
});
it('the Gangster must spend the attempt even if a sober Sailor survives', () => {
  const s = buildGame(
    [['Anna', 'sailor'], ...base.slice(1), ['Vic', 'gangster', 'good']],
    dawn,
    'bad-moon-rising',
  );
  const before = act(s, 'gangster', 'vic', { left: 'yes', right: 'no' });
  const after = apply(s, ...before.events);
  expect(after.players.anna?.alive).toBe(true);
  expect(act(after, 'gangster').blocked).toBeTruthy();
});

/** Exercise the late arrival's actual ability too, independently of start-up scheduling. */
function tryAbility(state: GameState, role: string) {
  const player = state.players.vic!;
  const nomination: GameEvent = {
    type: 'NominationMade',
    nominationId: 'a',
    nominatorId: 'minion',
    nomineeId: 'town2',
  };
  const day = tracksNominations(state) ? apply(state, nomination) : state;
  const next = { type: 'NightStarted', night: 2 } as const;
  const night = apply(state, died('town0'), next);
  const ctx = nightContext(night, 2, night.players.vic!, id);
  const b = characterModule(role).night;
  switch (role) {
    case 'beggar': {
      const after = apply(state, died('town0'));
      expect(canVote(apply(after, ...act(after, 'beggar', 'town0').events), null, 'vic')).toBe(
        true,
      );
      break;
    }
    case 'gangster': {
      const deal = act(state, 'gangster', 'vic', { left: 'yes', right: 'yes' });
      expect(deal.decisions.at(-1)?.options.map((o) => o.value)).toEqual(['town1', 'town2']);
      break;
    }
    case 'gnome': {
      const friends = apply(day, ...announceAmigo(state, player, 'town2', id()));
      const kill = proposeDayAction(
        friends,
        { kind: 'gnome', actorId: 'vic', playerId: 'minion' },
        {},
        id,
      );
      expect(apply(friends, ...kill.events).players.minion!.alive).toBe(false);
      break;
    }
    case 'matron': {
      const plan = matronPlan(state, 'vic', [['town1', 'demon']])!;
      expect(apply(state, plan.event).seating[1]).toBe('demon');
      break;
    }
    case 'judge': {
      const ruling = proposeDayAction(
        day,
        { kind: 'judge', judgeId: 'vic', playerId: 'town2', verdict: 'fail' },
        {},
        id,
      );
      expect(apply(day, ...ruling.events).pardons[0]?.nomineeId).toBe('town2');
      break;
    }
    case 'bishop':
      expect(bishopOwed(state)).toBe('evil');
      expect(canNominate(state, 'town0', 1)).toBe(false);
      break;
    case 'butcher':
      expect(
        butcherTurn(apply(day, { type: 'Executed', playerId: 'town2', survived: true }))?.player.id,
      ).toBe('vic');
      break;
    case 'gunslinger': {
      const voters = tracksNominations(day) ? apply(day, vote('minion')) : day;
      const shot = proposeDayAction(
        voters,
        { kind: 'gunslinger', gunslingerId: 'vic', targetId: 'minion' },
        {},
        id,
      );
      expect(apply(voters, ...shot.events).players.minion!.alive).toBe(false);
      break;
    }
    case 'scapegoat': {
      const save = proposeDayAction(
        day,
        { kind: 'execute', playerId: 'town2' },
        { scapegoat: 'yes' },
        id,
      );
      expect(apply(day, ...save.events).executions[0]?.playerId).toBe('vic');
      break;
    }
    case 'deviant':
      expect(
        proposeDayAction(
          state,
          { kind: 'exile', playerId: 'vic' },
          { support: 'yes', funny: 'yes' },
          id,
        ).events,
      ).toEqual([{ ...exile, survived: true }]);
      break;
    case 'voudon':
      expect(canVote(day, null, 'minion')).toBe(false);
      expect(canVote(apply(day, died('minion')), null, 'minion')).toBe(true);
      break;
    case 'barista':
    case 'cacklejack': {
      if (b?.kind !== 'decide') throw Error(role);
      if (role === 'barista') {
        const result = b.resolve(ctx, { who: 'town1', what: 'sober' });
        expect(abilityStatus(apply(night, ...result.events), 'town1').soberAndHealthy).toBe(true);
      } else {
        const change = b.resolve(ctx, { notMe: 'town0', target: 'vic', role: 'judge' });
        expect(apply(night, ...change.events).players.vic!.characterId).toBe('judge');
      }
      break;
    }
    case 'apprentice':
      if (b?.kind !== 'gain') throw Error(role);
      expect(b.choices(ctx).map((c) => c.characterId)).toEqual(
        scripts
          .getScript(state.scriptId)
          .characterIds.filter((c) => getCharacter(c).team === 'townsfolk'),
      );
      break;
    case 'harlot':
    case 'bonecollector':
    case 'thief':
    case 'bureaucrat': {
      if (b?.kind !== 'choose') throw Error(role);
      const result = resolveChoice(
        ctx,
        b,
        [role === 'bonecollector' ? 'town0' : 'minion'],
        { agree: 'yes', die: 'no' },
        null,
      );
      const after = apply(night, ...result.events);
      if (role === 'harlot')
        expect(result.character?.truth).toBe(night.players.minion!.characterId);
      else if (role === 'bonecollector') expect(hasAbility(after, 'town0')).toBe(true);
      else expect(voteWeight(after, 'minion')).toBe(role === 'thief' ? -1 : 3);
      break;
    }
    default:
      throw Error('Add a scenario for ' + role);
  }
}
