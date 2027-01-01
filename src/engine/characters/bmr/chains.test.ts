import { describe, expect, it } from 'vitest';
import { BAD_MOON_RISING as script } from '../../../data/scripts';
import { immediateTorDeath } from '../storyteller/tor';
import { pendingHindu, hinduChoices } from '../storyteller/hindu';
import { resolveDemonKills } from '../../resolution/demonKill';
import { dayActors } from '../../day/actions';
import { deadVoteToken, ferrymanOffer } from '../../day/nominations';
import type { GameEvent } from '../../model/events';
import type { GameState } from '../../model/state';
import { evilInfoCard, nightContext, stepNotices } from '../../night/brief';
import { buildNightPlan, stepBehaviour } from '../../night/plan';
import { resolveChoice } from '../../night/choice';
import { answerInOrder, allAnswered, type Answers } from '../../resolution/decisions';
import { killPlayer, executePlayer, savedBy } from '../../resolution/kill';
import { detectWin } from '../../resolution/wins';
import { registersAlive } from '../../selectors/status';
import { asSeenBy, dawnChanges } from '../../selectors/life';
import { abilityUsed, abilityWorks } from '../../selectors/status';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { resurrect } from './townsfolk';

let ids = 0;
const newId = () => 'chain-' + ++ids;
const table: SeatSpec[] = [
  ['Ann', 'grandmother'],
  ['Ben', 'sailor'],
  ['Cam', 'gambler'],
  ['Dee', 'godfather'],
  ['Eve', 'shabaloth'],
  ['Flo', 'courtier'],
  ['Gus', 'professor'],
  ['Hal', 'assassin'],
  ['Ivy', 'innkeeper'],
  ['Jo', 'fool'],
];
const add = (characterId: string): GameEvent => ({
  type: 'StorytellerCharacterAdded',
  characterId,
});
const die = (playerId: string): GameEvent => ({ type: 'PlayerDied', playerId, cause: 'other' });
const start = (changes: Record<string, string> = {}, extras: GameEvent[] = [], night = 2) =>
  buildGame(
    table.map(([name, role]): SeatSpec => [name, changes[name] ?? role]),
    [...extras, ...until({ kind: 'night', night })],
    script.id,
  );
const nightOf = (s: GameState) => {
  if (s.phase.kind !== 'night') throw Error('Expected night');
  return s.phase.night;
};
const dawn = (s: GameState) => apply(s, { type: 'DawnReached', night: nightOf(s) });
const next = (s: GameState) => apply(dawn(s), { type: 'NightStarted', night: nightOf(s) + 1 });
const say = (s: GameState) =>
  stepNotices(s, { kind: 'dawn', id: 'dawn', actorIds: [] }, nightOf(s), newId)
    .map((n) => n.text)
    .join(' ');
const plan = (s: GameState) => buildNightPlan(s, script, nightOf(s));
function play(
  s: GameState,
  id: string,
  targets: string[],
  answers: Answers = {},
  picked: string | null = null,
) {
  const step = plan(s).find((st) => st.id === id);
  if (!step) throw Error('Missing step ' + id);
  const b = stepBehaviour(step, nightOf(s));
  const ctx = nightContext(s, nightOf(s), s.players[step.actorIds[0]!]!, newId);
  const outcome =
    b?.kind === 'choose'
      ? resolveChoice(ctx, b, targets, answers, picked)
      : b?.kind === 'decide'
        ? b.resolve(ctx, answers)
        : null;
  if (!outcome) throw Error('Expected a decision or choice');
  return apply(s, ...outcome.events, {
    type: 'NightStepCompleted',
    stepId: id,
    night: nightOf(s),
    result: picked
      ? { kind: 'picked', characterId: picked, playerIds: targets }
      : { kind: 'choice', playerIds: targets },
  });
}
const raised = (s: GameState, id: string) => apply(s, ...resurrect(s, id, 'shabaloth'));
const link = (stepId: string, grandchild: string, night = 1): GameEvent => ({
  type: 'NightStepCompleted',
  night,
  stepId,
  result: { kind: 'players', playerIds: [grandchild] },
});
const attack = (s: GameState, id: string) =>
  apply(s, ...killPlayer(s, id, 'demon', {}, newId).events);

describe('Protection at the moment of each attack', () => {
  const killed = (s: GameState) => s.deaths.map((d) => d.playerId);
  const charged = (changes: Record<string, string> = {}) =>
    next(
      apply(start({ Eve: 'po', ...changes }), {
        type: 'NightStepCompleted',
        night: 2,
        stepId: 'po',
        result: { kind: 'declined' },
      }),
    );

  it('killing an evil neighbour first turns Tea Lady protection on for the second hit', () => {
    const n = start({ Ben: 'gossip', Cam: 'tealady', Eve: 'professor', Gus: 'shabaloth' });
    expect(killed(play(n, 'shabaloth', ['dee', 'ben']))).toEqual(['dee']);
    expect(killed(play(n, 'shabaloth', ['ben', 'dee']))).toEqual(['ben', 'dee']);
  });

  it('losing the Innkeeper removes safety and restores an unused drunk Fool in the same turn', () => {
    const n = play(start(), 'innkeeper', ['cam', 'jo'], { drunk: 'jo' });
    expect(killed(play(n, 'shabaloth', ['cam', 'ivy']))).toEqual(['ivy']);
    expect(killed(play(n, 'shabaloth', ['ivy', 'cam']))).toEqual(['ivy', 'cam']);
    for (const [first, second] of [
      ['jo', 'ivy'],
      ['ivy', 'jo'],
    ] as const) {
      const s = play(n, 'shabaloth', [first, second]);
      expect(killed(s)).toEqual(['ivy']);
      expect(abilityWorks(s, 'jo')).toBe(true);
      expect(abilityUsed(s, 'jo', 'fool')).toBe(first === 'ivy');
    }
  });

  it.each([
    ['cam', 'ben', 'ivy'],
    ['cam', 'ivy', 'ben'],
    ['ivy', 'cam', 'ben'],
    ['ben', 'cam', 'ivy'],
    ['ivy', 'ben', 'cam'],
    ['ben', 'ivy', 'cam'],
  ])('checks both overlapping saves for a charged Po attacking %s, %s, %s', (a, b, c) => {
    const n = play(charged({ Ben: 'tealady' }), 'innkeeper', ['cam', 'flo'], { drunk: 'flo' });
    const hit = play(n, 'po', [a, b, c]);
    expect(killed(hit)).toEqual([a, b, c].filter((id) => id !== 'cam' || c === 'cam'));
    expect(savedBy(hit, 'cam', 'demon')).toBeNull();
  });

  it.each([
    ['shabaloth', ['gus', 'cam']],
    ['shabaloth', ['cam', 'gus']],
    ['po', ['gus', 'cam', 'flo']],
    ['po', ['cam', 'gus', 'flo']],
    ['po', ['cam', 'flo', 'gus']],
  ] as const)('keeps only earlier deaths when %s picks a working Goon in %j', (id, picks) => {
    const n = id === 'po' ? charged({ Gus: 'goon' }) : start({ Gus: 'goon' });
    const hit = play(n, id, [...picks]);
    expect(killed(hit)).toEqual(picks.slice(0, picks.indexOf('gus')));
    expect(abilityWorks(hit, 'eve')).toBe(false);
  });

  it('tells the Storyteller why a drunk Shabaloth killed nobody', () => {
    const s = play(start(), 'courtier', [], {}, 'shabaloth');
    const b = stepBehaviour(
      plan(s).find((st) => st.id === 'shabaloth')!,
      2,
    );
    if (b?.kind !== 'choose') throw Error('Missing Shabaloth turn');
    const result = resolveChoice(
      nightContext(s, 2, s.players.eve!, newId),
      b,
      ['cam', 'flo'],
      {},
      null,
    );
    expect(result.events).toEqual([]);
    expect(result.summary).toMatch(/drunk/i);
  });
});

describe('Another Demon sharing the table with a Zombuul', () => {
  const attacked = () => play(start({ Cam: 'zombuul' }), 'shabaloth', ['cam', 'ben']);
  it('lets the Shabaloth return an apparently dead Zombuul and keeps the new life after the next execution', () => {
    const first = attacked();
    expect(first.players.cam).toMatchObject({ alive: true, registersDead: true });
    const back = play(next(first), 'before-turn-shabaloth', [], { regurgitate: 'cam' });
    expect(back.players.cam).toMatchObject({ alive: true, registersDead: false });
    expect(asSeenBy(back, 'eve').players.cam!.alive).toBe(false);
    expect(dawnChanges(back, 3).back).toContain('cam');
    const lastDemon = apply(dawn(back), die('eve'));
    const firstAgain = apply(lastDemon, ...executePlayer(lastDemon, 'cam', {}, newId).events);
    expect(detectWin(firstAgain)).toBeNull();
    expect(firstAgain.players.cam).toMatchObject({ alive: true, registersDead: true });
    expect(detectWin(attack(firstAgain, 'cam'))?.winner).toBe('good');
  });
  it('resets the ability after a real death too and keeps the public death if hit again before dawn', () => {
    const hit = attack(attacked(), 'cam');
    const back = play(next(hit), 'before-turn-shabaloth', [], { regurgitate: 'cam' });
    const again = play(back, 'shabaloth', ['cam', 'ben']);
    expect(again.players.cam).toMatchObject({ alive: true, registersDead: true });
    expect(say(again)).not.toContain('Cam');
  });
  it('a drunk, apparently dead Zombuul registers alive to the Shabaloth', () => {
    const drunk = apply(next(attacked()), {
      type: 'ReminderAdded',
      playerId: 'cam',
      sourceCharacterId: 'sweetheart',
      sourcePlayerId: null,
      label: 'Drunk',
      reminderId: 'drunk',
      expires: 'never',
    });
    expect(plan(drunk).some((s) => s.id === 'before-turn-shabaloth')).toBe(false);
  });
  it('keeps the public shroud but grants a new first death after changing away and back', () => {
    const changed = apply(
      attacked(),
      { type: 'CharacterChanged', playerId: 'cam', cause: 'pithag', characterId: 'chef' },
      { type: 'CharacterChanged', playerId: 'cam', cause: 'pithag', characterId: 'zombuul' },
    );
    expect(registersAlive(changed, changed.players.cam!)).toBe(true);
    expect(changed.players.cam!.registersDead).toBe(true);
    const hit = attack(changed, 'cam');
    expect(hit.players.cam!.alive).toBe(true);
    expect(registersAlive(hit, hit.players.cam!)).toBe(false);
    expect(attack(hit, 'cam').players.cam!.alive).toBe(false);
  });
});

describe('Dawn after more than one change to the same seat', () => {
  it('a Shabaloth revival followed by a new attack stays private, including a Moonchild who never learned of another death', () => {
    const n2 = play(start({ Cam: 'moonchild' }), 'shabaloth', ['cam', 'ben']);
    expect(dayActors(dawn(n2)).moonchild?.id).toBe('cam');
    const revived = play(next(n2), 'before-turn-shabaloth', [], { regurgitate: 'cam' });
    expect(asSeenBy(revived, 'eve').players.cam!.alive).toBe(false);
    const n3 = play(revived, 'shabaloth', ['cam', 'dee']);
    expect(n3.players.cam!.alive).toBe(false);
    expect(say(n3)).toContain('Dee died');
    expect(say(n3)).not.toContain('Cam');
    expect(dayActors(dawn(n3)).moonchild).toBeNull();
    expect(n3.deaths.filter((d) => d.playerId === 'cam')).toHaveLength(2);
  });
  it('a death followed by a Professor save stays private, including the instruction before dawn', () => {
    const n = play(start(), 'shabaloth', ['cam', 'ben']);
    const saved = play(n, 'professor', ['cam']);
    expect(saved.players.cam!.alive).toBe(true);
    expect(say(saved)).not.toContain('Cam');
    expect(say(saved)).toContain('No new deaths');
    expect(abilityUsed(saved, 'gus', 'professor')).toBe(true);
  });
  it('only the final change is announced when a dead player is raised, killed, then raised by the Professor', () => {
    const n2 = play(start(), 'shabaloth', ['cam', 'ben']);
    const again = play(next(n2), 'before-turn-shabaloth', [], { regurgitate: 'cam' });
    const n3 = play(again, 'shabaloth', ['cam', 'ben']);
    const alive = play(n3, 'professor', ['cam']);
    expect(say(alive).match(/Cam/g)).toHaveLength(1);
    expect(say(alive)).toContain('Cam is alive again');
    expect(alive.resurrections).toHaveLength(2);
  });
  it('the first apparent Zombuul death is still news even though the Demon lives', () => {
    const n = attack(start({ Eve: 'zombuul' }), 'eve');
    expect(n.players.eve!.alive).toBe(true);
    expect(say(n)).toContain('Eve died');
  });
  it('a Klutz in a mixed game also waits for a publicly learned death', () => {
    const killed = apply(start({ Cam: 'klutz' }), die('cam'));
    expect(dayActors(dawn(killed)).klutz?.id).toBe('cam');
    const s = apply(raised(next(killed), 'cam'), die('cam'));
    expect(dayActors(dawn(s)).klutz).toBeNull();
  });
  it('the Ferryman cannot create a second token after a revival and another death', () => {
    const d = dawn(apply(start({}, [add('ferryman')]), die('cam')));
    const before = apply(
      d,
      { type: 'DeadVoteSet', playerId: 'cam', spent: true },
      { type: 'NightStarted', night: 3 },
    );
    const alive = raised(before, 'cam');
    expect(deadVoteToken(alive, 'cam')).toBeNull();
    const again = dawn(apply(alive, die('cam')));
    expect(deadVoteToken(again, 'cam')).toBe('available');
    expect(ferrymanOffer(again)?.ids).not.toContain('cam');
  });
});

describe('Overlapping saves and repeated returns', () => {
  it('one Grandmother returning twice in a night gets two distinct visits and only her latest connection lasts', () => {
    const n2 = play(start(), 'shabaloth', ['ann', 'ben']);
    const first = play(next(n2), 'before-turn-shabaloth', [], { regurgitate: 'ann' });
    const learned = apply(first, link('grandmother', 'cam', 3));
    const hit = play(learned, 'shabaloth', ['ann', 'ben']);
    const second = play(hit, 'professor', ['ann']);
    const visits = plan(second).filter(
      (step) => step.characterId === 'grandmother' && step.actorIds.includes('ann'),
    );
    expect(visits).toHaveLength(1);
    const again = visits[0]!.id;
    expect(again).not.toBe('grandmother');
    const told = apply(second, link(again, 'flo', 3));
    const later = attack(next(told), 'cam');
    expect(later.players.ann!.alive).toBe(true);
    expect(attack(later, 'flo').players.ann!.alive).toBe(false);
  });
  it('a revived Tea Lady immediately restores protection before the next Shabaloth attack', () => {
    const n2 = play(start({ Ben: 'tealady' }), 'shabaloth', ['ben', 'dee']);
    const n3 = play(next(n2), 'before-turn-shabaloth', [], { regurgitate: 'ben' });
    expect(savedBy(n3, 'cam', 'demon')).toBe('tealady');
    expect(play(n3, 'shabaloth', ['cam', 'ann']).players.cam!.alive).toBe(true);
  });
  it.each([
    ['ben', 'cam', false],
    ['cam', 'ben', true],
  ] as const)(
    'resolves a hit on %s then %s in order, updating Tea Lady neighbours',
    (a, b, safe) => {
      const hit = play(start({ Ben: 'tealady' }), 'shabaloth', [a, b]);
      expect(hit.players.cam!.alive).toBe(safe);
      expect(hit.players.ben!.alive).toBe(false);
    },
  );
  it('a real Assassin can break four layers of protection, then the Professor returns a fresh Fool', () => {
    const s = start({ Ann: 'tealady' }, [
      add('stormcatcher'),
      { type: 'StormCatcherNamed', characterId: 'fool' },
    ]);
    const safe = play(s, 'innkeeper', ['jo', 'cam'], { drunk: 'cam' });
    const attacked = play(safe, 'shabaloth', ['jo', 'ben']);
    expect(abilityUsed(attacked, 'jo', 'fool')).toBe(false);
    expect(killPlayer(attacked, 'jo', 'assassin', {}, newId).decisions[0]?.id).toBe('storm');
    const spared = play(attacked, 'assassin', ['jo'], { storm: 'save' });
    expect(spared.players.jo!.alive).toBe(true);
    expect(abilityUsed(spared, 'hal', 'assassin')).toBe(true);
    const dead = play(attacked, 'assassin', ['jo'], { storm: 'kill' });
    expect(dead.players.jo!.alive).toBe(false);
    const back = play(dead, 'professor', ['jo']);
    expect(back.players.jo!.alive).toBe(true);
    expect(abilityUsed(back, 'jo', 'fool')).toBe(false);
    expect(say(back)).not.toContain('Jo');
  });
  it('the Devil’s Advocate, Pacifist and Ventriloquist can all keep a Fool’s own save intact', () => {
    const s = start({ Hal: 'devilsadvocate', Ben: 'pacifist' }, [add('ventriloquist')]);
    const d = dawn(play(s, 'devilsadvocate', ['jo']));
    const first = executePlayer(d, 'jo', {}, newId);
    expect(first.decisions).toEqual([]);
    expect(first.died).toBe(false);
    const day3 = dawn(apply(d, ...first.events, { type: 'NightStarted', night: 3 }));
    const decisions: Answers[] = [
      { ventriloquist: 'save' },
      { ventriloquist: 'pass', pacifist: 'no' },
    ];
    for (const a of decisions) {
      const res = executePlayer(day3, 'jo', a, newId);
      expect(res.died).toBe(false);
      expect(res.events).toContainEqual(
        expect.objectContaining({
          type: 'Executed',
          savedBy: a.ventriloquist === 'save' ? 'ventriloquist' : 'pacifist',
        }),
      );
      expect(abilityUsed(apply(day3, ...res.events), 'jo', 'fool')).toBe(false);
    }
  });
});

describe('Combined Storyteller rules during a Shabaloth attack', () => {
  const consequences = () => {
    const reminder = { when: 'night', note: 'Consider changing one hit.', attack: true } as const;
    return next(
      apply(
        start({}, [
          add('hellslibrarian'),
          add('angel'),
          { type: 'AngelProtectionSet', playerIds: ['cam'] },
        ]),
        die('cam'),
        { type: 'AngelConsequenceSet', deathIndex: 0, reminder: { playerId: 'eve', ...reminder } },
        { type: 'LibrarianConsequenceSet', playerId: 'eve', reminderId: 'a', reminder },
      ),
    );
  };
  it('does not ask about the same unspent consequence on the next attack before settling this one', () => {
    const n = consequences();
    const result = resolveDemonKills(n, 'eve', ['jo', 'ivy'], {}, newId);
    expect(result.decisions.map((d) => d.id)).toEqual(['1:angel-0']);
    expect(result.events).toEqual([]);
  });
  it('editing an earlier intervention requires a fresh ruling even when the same question returns', () => {
    const n = consequences();
    const hits = (answers: Answers) =>
      resolveDemonKills(n, 'eve', ['jo', 'ivy'], answers, newId).decisions;
    const first = '1:angel-0',
      second = '2:librarian-a';
    const original = { [first]: 'stop', [second]: 'stop' };
    expect(hits(original).map((d) => d.question)).toEqual([
      expect.stringContaining('Attack 1 · Angel'),
      expect.stringContaining('Attack 2 · Hell’s Librarian'),
    ]);
    expect(answerInOrder(hits(original), original, second, 'normal')).toEqual({
      [first]: 'stop',
      [second]: 'normal',
    });
    const edit = answerInOrder(hits(original), original, first, 'normal');
    const back = answerInOrder(hits(edit), edit, first, 'stop');
    expect(back).toEqual({ [first]: 'stop' });
    expect(allAnswered(hits(back), back)).toBe(false);
  });
  it('can stop one attack and redirect the second, spending exactly the two chosen reminders', () => {
    const n = consequences();
    const after = play(n, 'shabaloth', ['jo', 'ivy'], {
      '1:angel-0': 'stop',
      '2:librarian-a': 'redirect',
      '2:librarian-a-target': 'hal',
    });
    expect(after.deaths.map((d) => d.playerId)).toEqual(['cam', 'hal']);
    expect(abilityUsed(after, 'jo', 'fool')).toBe(false);
    expect(resolveDemonKills(after, 'eve', ['jo', 'ivy'], {}, newId).decisions).toEqual([]);
  });
  it('only a real death triggers Tor and Hindu, in that order, and the dawn introduction hides the character', () => {
    const s = start({}, [
      add('hindu'),
      add('tor'),
      add('stormcatcher'),
      { type: 'StormCatcherNamed', characterId: 'fool' },
    ]);
    const hit = play(s, 'shabaloth', ['jo', 'cam']);
    expect(hit.deaths).toHaveLength(1);
    expect(immediateTorDeath(hit)?.playerId).toBe('cam');
    expect(pendingHindu(hit)?.hindu.number).toBe(1);
    const traveller = hinduChoices(hit).choices[0]!;
    const back = apply(
      hit,
      { type: 'TorDeathShown', playerId: 'cam' },
      { type: 'HinduReincarnated', playerId: 'cam', characterId: traveller.id },
      { type: 'HinduIntroduced', playerId: 'cam' },
    );
    expect(back.players.cam!.alive).toBe(true);
    expect(immediateTorDeath(back)).toBeUndefined();
    expect(pendingHindu(back)).toBeUndefined();
    expect(say(back)).toContain('came back as a Traveller');
    expect(say(back)).not.toContain(traveller.name);
    expect(say(back)).not.toMatch(/died|Gambler|good|evil/i);
  });
});

describe('Multiple copies and extra turns', () => {
  const twice = (who: string, roles: Record<string, string> = {}) => {
    const s = buildGame(
      [
        ...table.map(([name, role]): SeatSpec => [name, roles[name] ?? role]),
        ['Kim', 'barista', 'good'],
      ],
      until({ kind: 'night', night: 2 }),
      script.id,
    );
    return play(s, 'barista', [], { who, what: 'twice' });
  };
  it('an extra Shabaloth turn gives both sets of victims as options on the next night', () => {
    const first = play(twice('eve'), 'shabaloth', ['cam', 'dee']);
    const n = next(play(first, 'shabaloth-twice', ['hal', 'flo']));
    const prep = plan(n).find((s) => s.id === 'before-turn-shabaloth')!;
    const b = stepBehaviour(prep, 3);
    if (b?.kind !== 'decide') throw Error('Missing resurrection choice');
    const ctx = nightContext(n, 3, n.players.eve!, newId);
    expect(b.decisions(ctx, {})[0]?.options.map((o) => o.value)).toEqual([
      'cam',
      'dee',
      'hal',
      'flo',
      'none',
    ]);
    const returned = play(n, prep.id, [], { regurgitate: 'flo' });
    expect(returned.players.flo!.alive).toBe(true);
    expect(plan(returned).filter((s) => s.id.startsWith('before-turn-'))).toHaveLength(1);
  });
  it('a second Exorcist turn can stop the Demon after the first missed', () => {
    const n = twice('cam', { Cam: 'exorcist' });
    const after = play(play(n, 'exorcist', ['ann']), 'exorcist-twice', ['eve']);
    expect(plan(after).find((s) => s.id === 'shabaloth')?.asleep).toBe(true);
    expect(
      plan(after)
        .filter((s) => s.kind === 'told' && s.characterId === 'exorcist')
        .map((s) => s.message),
    ).toHaveLength(1);
  });
  it('two successful Exorcists are each named to the Demon after their own choice', () => {
    const n = start({ Cam: 'exorcist', Flo: 'exorcist' }, [add('pope')]);
    const both = play(play(n, 'exorcist', ['eve']), 'exorcist@p6', ['eve']);
    const steps = plan(both);
    for (const [id, name] of [
      ['exorcist', 'Cam'],
      ['exorcist@p6', 'Flo'],
    ] as const) {
      const told = steps[steps.findIndex((s) => s.id === id) + 1];
      expect(told?.actorIds).toEqual(['eve']);
      expect(told?.message).toContain(name);
      expect(stepNotices(both, told!, 2, newId)[0]?.text).toContain('point to ' + name);
    }
  });
  it('all working Lunatics are introduced to the Demon and none to the Minions', () => {
    const n = start({ Cam: 'lunatic', Flo: 'lunatic' }, [add('pope')], 1);
    const demon = evilInfoCard(
      n,
      plan(n).find((s) => s.kind === 'demoninfo')!,
    );
    const minions = evilInfoCard(
      n,
      plan(n).find((s) => s.kind === 'minioninfo')!,
    );
    expect(JSON.stringify(demon)).toContain('Cam');
    expect(JSON.stringify(demon)).toContain('Flo');
    expect(JSON.stringify(minions)).not.toMatch(/Cam|Flo/);
    const small = buildGame(
      [
        ['Cam', 'lunatic'],
        ['Flo', 'lunatic'],
        ['Eve', 'shabaloth'],
        ['Hal', 'assassin'],
        ['Jo', 'fool'],
        ['Ann', 'grandmother'],
      ],
      [add('pope'), ...until({ kind: 'night', night: 1 })],
      script.id,
    );
    const shown = plan(small)
      .filter((s) => s.kind === 'told' && s.characterId === 'lunatic')
      .map((s) => s.message)
      .join(' ');
    expect(shown).toContain('Cam');
    expect(shown).toContain('Flo');
    expect(shown).not.toContain('Hal');
  });
  it.each(['exorcist', 'devilsadvocate'])(
    '%s cannot repeat either of last night’s two choices',
    (role) => {
      const s = twice('cam', { Cam: role });
      const n = next(play(play(s, role, ['ann']), role + '-twice', ['jo']));
      const b = stepBehaviour(
        plan(n).find((st) => st.id === role)!,
        3,
      );
      if (b?.kind !== 'choose') throw Error('Expected a choice');
      const ctx = nightContext(n, 3, n.players.cam!, newId);
      expect(b.canChoose?.(ctx, 'ann')).toBe(false);
      expect(b.canChoose?.(ctx, 'jo')).toBe(false);
      expect(b.canChoose?.(ctx, 'gus')).toBe(true);
    },
  );
  it('a Barista grants a fresh Fool two saves that expire normally', () => {
    const s = twice('jo');
    const after = attack(attack(s, 'jo'), 'jo');
    expect(after.players.jo!.alive).toBe(true);
    expect(attack(after, 'jo').players.jo!.alive).toBe(false);
    expect(attack(next(after), 'jo').players.jo!.alive).toBe(false);
  });
});

describe('A new life and old reminders', () => {
  it('a revived Courtier can choose again without reviving last life’s three-night drunkenness', () => {
    const n1 = play(start({}, [], 1), 'courtier', [], {}, 'innkeeper');
    expect(abilityWorks(n1, 'ivy')).toBe(false);
    const n2 = apply(next(n1), die('flo'));
    expect(abilityWorks(n2, 'ivy')).toBe(true);
    const saved = play(n2, 'professor', ['flo']);
    expect(abilityWorks(saved, 'ivy')).toBe(true);
    expect(abilityUsed(saved, 'flo', 'courtier')).toBe(false);
    const n3 = play(next(saved), 'courtier', [], {}, 'sailor');
    expect(abilityWorks(n3, 'ben')).toBe(false);
    expect(abilityWorks(n3, 'ivy')).toBe(true);
  });
  it('a revived Innkeeper does not bring the old safety and drunkenness back', () => {
    const n = play(start(), 'innkeeper', ['cam', 'ben'], { drunk: 'ben' });
    expect(savedBy(n, 'cam', 'demon')).toBe('innkeeper');
    const raisedAgain = play(apply(n, die('ivy')), 'professor', ['ivy']);
    expect(savedBy(raisedAgain, 'cam', 'demon')).toBeNull();
    expect(abilityWorks(raisedAgain, 'ben')).toBe(true);
  });
  it('the Courtier changing away and back cannot reactivate an old effect either', () => {
    const n = play(start(), 'courtier', [], {}, 'sailor');
    const back = apply(
      n,
      { type: 'CharacterChanged', playerId: 'flo', characterId: 'gossip', cause: 'cacklejack' },
      { type: 'CharacterChanged', playerId: 'flo', characterId: 'courtier', cause: 'cacklejack' },
    );
    expect(abilityWorks(back, 'ben')).toBe(true);
  });
  it('a fresh Fool is still affected by other living sources and the game-wide Fibbin remains spent', () => {
    let s = attack(start({}, [add('fibbin')]), 'jo');
    expect(abilityUsed(s, 'jo', 'fool')).toBe(true);
    s = apply(s, {
      type: 'ReminderAdded',
      reminderId: newId(),
      playerId: 'jo',
      sourceCharacterId: 'fibbin',
      sourcePlayerId: null,
      label: 'No Ability',
      expires: 'never',
    });
    s = play(s, 'courtier', [], {}, 'fool');
    const back = play(apply(s, die('jo')), 'professor', ['jo']);
    expect(abilityUsed(back, 'jo', 'fool')).toBe(false);
    expect(abilityWorks(back, 'jo')).toBe(false);
    expect(abilityUsed(back, 'jo', 'fibbin')).toBe(true);
  });
});

describe('Pope families, protection and Toymaker', () => {
  const family = (second: string, extras: GameEvent[] = []) =>
    next(
      apply(
        start({ Ben: 'grandmother', Eve: 'zombuul' }, [add('pope'), ...extras], 1),
        link('grandmother', 'cam'),
        link('grandmother@p2', second),
      ),
    );
  it('each Grandmother has her own grandchild, even after the first Grandmother dies', () => {
    const s = family('flo');
    const first = attack(s, 'cam');
    expect(first.players.ann!.alive).toBe(false);
    expect(first.players.ben!.alive).toBe(true);
    expect(attack(first, 'flo').players.ben!.alive).toBe(false);
  });
  it('a shared grandchild can trigger two deaths, each with a separate protection check', () => {
    const s = family('cam');
    expect(attack(s, 'cam').deaths.map((d) => d.playerId)).toEqual(['cam', 'ann', 'ben']);
    const safe = play(s, 'innkeeper', ['ann', 'jo'], { drunk: 'jo' });
    expect(attack(safe, 'cam').deaths.map((d) => d.playerId)).toEqual(['cam', 'ben']);
  });
  it('a shared grandchild can make an otherwise safe single attack lethal for Toymaker', () => {
    const s = apply(
      family('cam', [add('toymaker')]),
      ...['dee', 'flo', 'gus', 'ivy', 'hal'].map(die),
    );
    expect(plan(s).find((st) => st.id === 'zombuul')?.toymaker?.forced).toBe(true);
  });
  it('Storm Catcher and Innkeeper preserve the Fool’s own save until an execution', () => {
    const n = play(
      start({}, [add('stormcatcher'), { type: 'StormCatcherNamed', characterId: 'fool' }]),
      'innkeeper',
      ['jo', 'cam'],
      { drunk: 'cam' },
    );
    const after = attack(n, 'jo');
    expect(abilityUsed(after, 'jo', 'fool')).toBe(false);
    expect(savedBy(after, 'jo', 'demon')).toBe('stormcatcher');
    const d = dawn(after);
    const executed = apply(d, ...executePlayer(d, 'jo', {}, newId).events);
    expect(executed.players.jo!.alive).toBe(true);
    expect(abilityUsed(executed, 'jo', 'fool')).toBe(true);
  });
});
