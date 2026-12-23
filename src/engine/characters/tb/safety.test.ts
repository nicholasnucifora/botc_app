import { it, expect, describe } from 'vitest';
import { buildGame, apply, until } from '../../testing/builders';
import { ctx, die, mark, newId, dawn, next, extra } from '../../testing/snv';
import { characterModule } from '../registry';
import { resolveChoice } from '../../night/choice';
import { resolveDemonKill, fangGuJumped } from '../../resolution/demonKill';
import { abilityWorks, hasAbility, abilityStatus, remindersOn } from '../../selectors/status';
import { canUseFibbin } from '../storyteller/fibbin';
import type { GameState } from '../../model/state';
import { duskWin } from '../../resolution/wins';
const table = (demon: string, last = 'recluse', first = 'soldier') =>
  buildGame(
    [
      ['Ann', demon],
      ['Ben', first],
      ['Cat', 'spy'],
      ['Dan', 'monk'],
      ['Eve', 'poisoner'],
      ['Fin', last],
      ['Gus', 'mayor'],
      ['Hal', 'saint'],
    ],
    [extra('fibbin'), ...until({ kind: 'night', night: 2 })],
  );
function act(s: GameState, actor: string, target: string) {
  const b = characterModule(s.players[actor]!.characterId!).night;
  if (b?.kind !== 'choose') throw Error('no ability');
  return apply(s, ...resolveChoice(ctx(s, actor), b, [target], {}, null).events);
}
const protect = (s: GameState, target: string) => act(s, 'dan', target);
const attack = (s: GameState, target: string, answers: Record<string, string> = {}) =>
  resolveDemonKill(s, 'ann', target, answers, newId);
const poison = (s: GameState, id: string) => apply(s, mark(id, 'Poisoned', 'poisoner', 'eve'));

describe('Safe from harmful Demon effects', () => {
  it('No Dashii stops at a Soldier. A Monk can shield the other side until dawn', () => {
    const s = table('nodashii');
    expect(abilityWorks(s, 'ben')).toBe(true);
    expect(abilityWorks(s, 'dan')).toBe(true);
    expect(abilityWorks(s, 'gus')).toBe(false);
    const safe = protect(s, 'gus');
    expect(abilityWorks(safe, 'gus')).toBe(true);
    expect(abilityWorks(dawn(safe), 'gus')).toBe(false);
    expect(abilityWorks(apply(safe, die('dan')), 'gus')).toBe(false);
    const impaired = poison(s, 'ben');
    expect(abilityWorks(impaired, 'ben')).toBe(false);
    expect(abilityWorks(apply(impaired, die('eve')), 'ben')).toBe(true);
    expect(abilityWorks(apply(s, die('ben')), 'ben')).toBe(false);
  });
  it('blocks new Pukka poison without cancelling a previous attack, or rescues that victim separately', () => {
    const start = table('pukka');
    for (const s of [act(start, 'ann', 'ben'), act(protect(start, 'ben'), 'ann', 'ben')]) {
      expect(abilityWorks(s, 'ben')).toBe(true);
      expect(s.reminders.filter((r) => r.sourceCharacterId === 'pukka')).toEqual([]);
      expect(act(next(s), 'ann', 'hal').players.ben!.alive).toBe(true);
    }
    const earlier = next(act(start, 'ann', 'hal'));
    const blocked = act(protect(earlier, 'fin'), 'ann', 'fin');
    expect(blocked.players.hal!.alive).toBe(false);
    expect(blocked.reminders.some((r) => r.sourceCharacterId === 'pukka')).toBe(false);
    const safe = protect(earlier, 'hal');
    expect(abilityWorks(safe, 'hal')).toBe(true);
    const saved = act(safe, 'ann', 'fin');
    expect(saved.players.hal!.alive).toBe(true);
    expect(abilityWorks(dawn(saved), 'hal')).toBe(true);
    expect(abilityWorks(saved, 'fin')).toBe(false);
    const disabled = act(poison(start, 'ben'), 'ann', 'ben');
    expect(disabled.reminders.some((r) => r.sourceCharacterId === 'pukka')).toBe(true);
  });
  it('Monk removes the Vortox requirement for one clue. Fibbin and Poisoner stay separate', () => {
    const s = table('vortox', 'recluse', 'empath');
    expect(ctx(s, 'ben').falseInfo).toBe(true);
    const safe = protect(s, 'ben');
    expect(ctx(safe, 'ben').falseInfo).toBe(false);
    expect(canUseFibbin(safe, safe.players.ben!)).toBe(true);
    expect(ctx(poison(safe, 'ben'), 'ben')).toMatchObject({ sober: false, falseInfo: false });
    expect(ctx(poison(safe, 'dan'), 'ben').falseInfo).toBe(true);
    expect(duskWin(dawn(safe), 2)?.winner).toBe('evil');
  });
  it('a protected Fang Gu cannot die in a jump. An ordinary kill leaves the jump for later', () => {
    const s = protect(table('fanggu'), 'ann');
    const after = apply(s, ...attack(s, 'hal').events);
    expect(after.players.ann!.alive).toBe(true);
    expect(after.players.hal!.alive).toBe(false);
    expect(fangGuJumped(after)).toBe(false);
    const later = next(after);
    const jumped = apply(later, ...attack(later, 'fin', { fangguRegister: 'yes' }).events);
    expect(jumped.players.ann!.alive).toBe(false);
    expect(jumped.players.fin!.characterId).toBe('fanggu');
  });
});
describe('The final target counts for Demon abilities', () => {
  it.each(['cat', 'fin'])(
    'asks for %s after a Mayor bounce, only on an available jump',
    (target) => {
      const s = table('fanggu');
      const kill = (answer: string) =>
        apply(s, ...attack(s, 'gus', { mayor: target, fangguRegister: answer }).events);
      const p = attack(s, 'gus', { mayor: target });
      expect(p.decisions.map((d) => d.id)).toEqual(['mayor', 'fangguRegister']);
      expect(p.events).toEqual([]);
      const jumped = kill('yes');
      expect(jumped.players[target]!.characterId).toBe('fanggu');
      expect(jumped.players.ann!.alive).toBe(false);
      expect(
        resolveDemonKill(next(jumped), target, target === 'cat' ? 'fin' : 'cat', {}, newId)
          .decisions,
      ).toEqual([]);
      expect(kill('no').players[target]!.alive).toBe(false);
      expect(attack(protect(s, target), target).decisions).toEqual([]);
      expect(attack(poison(s, target), target).decisions).toEqual([]);
    },
  );
  it.each(['cat', 'fin'])(
    'chooses whether %s counts as a Minion for Vigormortis and then checks protection',
    (target) => {
      const s = table('vigormortis');
      const p = attack(s, target);
      expect(p.decisions.map((d) => d.id)).toEqual(['vigormortisRegister']);
      expect(p.events).toEqual([]);
      const killed = apply(s, ...attack(s, target, { vigormortisRegister: 'no' }).events);
      expect(hasAbility(killed, target)).toBe(false);
      const victim = target === 'cat' ? 'ben' : 'gus';
      const protectedState = protect(s, victim);
      const saved = apply(
        protectedState,
        ...attack(protectedState, target, { vigormortisRegister: 'yes', vigormortis: victim })
          .events,
      );
      expect(hasAbility(saved, target)).toBe(true);
      expect(abilityStatus(saved, victim).poisonedBy).toBeNull();
      expect(
        remindersOn(dawn(saved), victim).some((r) => r.sourceCharacterId === 'vigormortis'),
      ).toBe(target === 'fin');
      expect(attack(protect(s, target), target).decisions).toEqual([]);
      const impaired = attack(poison(s, target), target);
      expect(impaired.decisions.map((d) => d.id)).toEqual(target === 'cat' ? ['vigormortis'] : []);
    },
  );
});
