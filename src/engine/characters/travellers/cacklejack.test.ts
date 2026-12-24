import { describe, expect, it } from 'vitest';
import { getScript } from '../../../data/scripts';
import { proposeDayAction } from '../../day/actions';
import { dayNotices } from '../../day/notices';
import { noteText } from '../../day/note';
import type { GameState } from '../../model/state';
import { nightContext } from '../../night/brief';
import { buildNightPlan, stepBehaviour } from '../../night/plan';
import { alignmentOf } from '../../selectors/players';
import { apply, buildGame, until } from '../../testing/builders';
import { characterModule } from '../registry';

const ids = () => 'mark';
const game = (script = 'trouble-brewing') =>
  buildGame(
    [
      ['Alice', 'chef'],
      ['Bea', 'empath'],
      ['Cal', 'soldier'],
      ['Dan', 'poisoner'],
      ['Eva', 'imp'],
      ['Jack', 'cacklejack', 'good'],
      ['Bob', 'bishop', 'evil'],
    ],
    until({ kind: 'night', night: 1 }),
    script,
  );
const day = (script?: string) => apply(game(script), { type: 'DawnReached', night: 1 });
const mark = (s: GameState, playerId = 'alice') =>
  apply(
    s,
    ...proposeDayAction(s, { kind: 'cacklejack', actorId: 'jack', playerId }, {}, ids).events,
  );
const night = (s: GameState) => apply(s, { type: 'NightStarted', night: 2 });
const plan = (s: GameState, n = 2) => buildNightPlan(s, getScript(s.scriptId), n);
const ctx = (s: GameState) => nightContext(s, 2, s.players.jack!, ids);
const behaviour = () => {
  const b = characterModule('cacklejack').night;
  if (b?.kind !== 'decide') throw Error('Missing Storyteller choice');
  return b;
};
const change = (s: GameState, answers: Record<string, string>) =>
  apply(s, ...behaviour().resolve(ctx(s), answers).events, {
    type: 'NightStepCompleted',
    night: 2,
    stepId: 'cacklejack',
    result: { kind: 'done' },
  });
const note = (s: GameState) => dayNotices(s).find((n) => n.characterId === 'cacklejack');

describe('Cacklejack', () => {
  it('a fresh character does not restore the game’s spent Fibbin', () => {
    const s = night(
      mark(
        apply(day(), {
          type: 'ReminderAdded',
          playerId: 'bea',
          reminderId: 'fib',
          sourceCharacterId: 'fibbin',
          sourcePlayerId: null,
          expires: 'never',
          label: 'No Ability',
        }),
      ),
    );
    const after = change(s, { target: 'bea', role: 'monk' });
    expect(after.players.bea?.characterId).toBe('monk');
    expect(after.reminders.some((r) => r.id === 'fib')).toBe(true);
  });
  it.each(['trouble-brewing', 'bad-moon-rising', 'sects-and-violets'])(
    'on %s marks one player in either part of the day, until dawn',
    (script) => {
      expect(plan(game(script), 1).some((s) => s.id === 'cacklejack')).toBe(false);
      const start = day(script);
      expect(note(start)?.act?.kind).toBe('cacklejack');
      const open = apply(mark(start), { type: 'NominationsOpened' });
      expect(noteText(note(open)!.parts, open)).toContain('Alice');
      const s = night(mark(open, 'bea'));
      expect(s.reminders.map((r) => r.playerId)).toEqual(['bea']);
      const step = plan(s).find((p) => p.id === 'cacklejack')!;
      expect(stepBehaviour(step, 2)?.kind).toBe('decide');
      const d = behaviour().decisions(ctx(s), {})[0]!;
      expect(d.id).toBe('target');
      expect(d.options.map((o) => o.value)).not.toContain('bea');
      expect(behaviour().resolve(ctx(s), { target: 'bea', role: 'chef' }).events).toEqual([]);
      const next = apply(s, { type: 'DawnReached', night: 2 });
      expect(next.reminders).toEqual([]);
      expect(note(next)?.act?.label).toContain('Not Me');
    },
  );
  it('recovers a missed mark explicitly without inventing a choice', () => {
    const s = night(day());
    const b = behaviour();
    expect(b.decisions(ctx(s), {})[0]?.id).toBe('notMe');
    expect(b.resolve(ctx(s), { target: 'cal', role: 'chef' }).events).toEqual([]);
    expect(
      b
        .decisions(ctx(s), { notMe: 'cal' })
        .at(-1)
        ?.options.map((o) => o.value),
    ).not.toContain('cal');
    const changed = change(s, { notMe: 'none', target: 'cal', role: 'chef' });
    expect(changed.players.cal?.characterId).toBe('chef');
  });
  it('tells the new Chef first, gives fresh info and preserves alignment', () => {
    const s = night(mark(day()));
    const changed = change(s, { target: 'dan', role: 'chef' });
    expect(alignmentOf(changed.players.dan!)).toBe('evil');
    const steps = plan(changed);
    const i = steps.findIndex((p) => p.id === 'cacklejack');
    expect(steps[i + 1]).toMatchObject({ kind: 'youare', actorIds: ['dan'], characterId: 'chef' });
    expect(steps[i + 2]).toMatchObject({
      kind: 'character',
      actorIds: ['dan'],
      characterId: 'chef',
      first: true,
    });
    expect(steps.some((p) => p.characterId === 'poisoner')).toBe(false);
  });
  it('allows in-play roles and keeps both copies waking on later nights', () => {
    const s = night(mark(day()));
    const roles = behaviour().decisions(ctx(s), { target: 'cal' }).at(-1)!;
    expect(roles.pick).toBe('character');
    expect(roles.options.map((o) => o.value)).not.toContain('soldier');
    expect(roles.options.map((o) => o.value)).toContain('empath');
    const changed = change(s, { target: 'cal', role: 'empath' });
    for (const n of [2, 3]) {
      const steps = plan(changed, n).filter(
        (p) => p.characterId === 'empath' && p.kind === 'character',
      );
      expect(steps.map((p) => p.actorIds[0])).toEqual(['bea', 'cal']);
      expect(new Set(steps.map((p) => p.id)).size).toBe(2);
    }
  });
  it('keeps a new Drunk’s existing Chef token quiet without repeating the starting clue', () => {
    const changed = change(night(mark(day(), 'cal')), {
      target: 'alice',
      role: 'drunk',
      believes: 'chef',
    });
    expect(changed.players.alice?.characterId).toBe('drunk');
    expect(plan(changed).filter((t) => t.actorIds.includes('alice'))).toEqual([]);
  });
  it('can change a dead player, keeps Travellers separate and never shows the Drunk', () => {
    const s = night(mark(apply(day(), { type: 'PlayerDied', playerId: 'cal', cause: 'other' })));
    const roles = behaviour()
      .decisions(ctx(s), { target: 'bob' })
      .at(-1)!
      .options.map((o) => o.value);
    expect(roles).toContain('judge');
    expect(roles).not.toContain('chef');
    const changed = change(s, { target: 'cal', role: 'drunk', believes: 'chef' });
    expect(changed.players.cal).toMatchObject({
      characterId: 'drunk',
      believedCharacterId: 'chef',
      alive: false,
    });
    expect(plan(changed).find((p) => p.kind === 'youare')?.characterId).toBe('chef');
    expect(plan(changed).some((p) => p.actorIds.includes('cal') && p.kind === 'character')).toBe(
      false,
    );
  });
  it('shows a new Apprentice their token before asking which ability to give them', () => {
    const steps = plan(change(night(mark(day())), { target: 'bob', role: 'apprentice' }));
    const i = steps.findIndex((p) => p.id === 'cacklejack');
    expect(steps[i + 1]).toMatchObject({ kind: 'youare', characterId: 'apprentice' });
    expect(stepBehaviour(steps[i + 1]!, 2)).toBeUndefined();
    expect(stepBehaviour(steps[i + 2]!, 2)?.kind).toBe('gain');
  });
  it('asks for the token to show a Lunatic and keeps the real character private', () => {
    const s = night(mark(day('bad-moon-rising')));
    const picks = { target: 'bea', role: 'lunatic' };
    expect(behaviour().resolve(ctx(s), picks).events).toEqual([]);
    const changed = change(s, { ...picks, believes: 'po' });
    const reveal = plan(changed).find((p) => p.kind === 'youare')!;
    expect(reveal).toMatchObject({ actorIds: ['bea'], characterId: 'po' });
    expect(stepBehaviour(reveal, 2)).toBeUndefined();
    expect(plan(changed).some((p) => p.id === 'lunatic')).toBe(false);
    expect(plan(changed, 3).find((p) => p.id === 'lunatic')?.actorIds).toEqual(['bea']);
  });
  it('keeps the Drunk and the real Empath separate and restores a spent ability', () => {
    const s = night(
      mark(
        apply(day(), {
          type: 'ReminderAdded',
          reminderId: 'spent',
          label: 'No Ability',
          playerId: 'cal',
          sourceCharacterId: 'slayer',
          sourcePlayerId: 'cal',
          expires: 'never',
        }),
      ),
    );
    const changed = change(s, { target: 'cal', role: 'drunk', believes: 'empath' });
    expect(changed.reminders.some((r) => r.id === 'spent')).toBe(false);
    expect(
      plan(changed)
        .filter((p) => p.kind === 'character' && p.characterId === 'empath')
        .map((p) => p.actorIds[0]),
    ).toEqual(['bea', 'cal']);
  });
  it('leaves the new Fortune Teller’s red herring to the Storyteller', () => {
    const s = night(mark(day()));
    const picks = { target: 'cal', role: 'fortuneteller' };
    expect(behaviour().resolve(ctx(s), picks).events).toEqual([]);
    expect(behaviour().resolve(ctx(s), { ...picks, herring: 'dan' }).events).toEqual([]);
    expect(change(s, { ...picks, herring: 'bea' }).redHerringId).toBe('bea');
  });
  it('does not change anyone while poisoned or after exile', () => {
    const s = mark(day());
    const poisoned = night(
      apply(s, {
        type: 'ReminderAdded',
        reminderId: 'p',
        label: 'Poisoned',
        playerId: 'jack',
        sourceCharacterId: 'poisoner',
        sourcePlayerId: 'dan',
        expires: 'dawn',
      }),
    );
    expect(behaviour().decisions(ctx(poisoned), {})).toEqual([]);
    expect(behaviour().resolve(ctx(poisoned), { target: 'cal', role: 'chef' }).events).toEqual([]);
    expect(
      plan(night(apply(s, { type: 'Exiled', playerId: 'jack' }))).some(
        (p) => p.id === 'cacklejack',
      ),
    ).toBe(false);
  });
});
