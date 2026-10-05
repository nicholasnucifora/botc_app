import type { Highlight, Notice } from '../../night/behaviour';
import { SCARLET_WOMAN_MIN_ALIVE, scarletWomanHeir } from '../../resolution/death';
import { monkProtected, resolveDemonKill } from '../../resolution/demonKill';
import { alivePlayers } from '../../selectors/life';
import { characterOf, seatedPlayers } from '../../selectors/players';
import { abilityUsed, abilityWorks } from '../../selectors/status';
import { hasStorytellerCharacter } from '../../selectors/storyteller';
import type { CharacterModule } from '../types';

/**
 * "Each night*, choose a player: they die. If you kill yourself this way, a Minion becomes the
 * Imp." By day: if the Demon dies, good wins, unless the Scarlet Woman takes over.
 */
export const imp: CharacterModule = {
  id: 'imp',
  night: {
    kind: 'choose',
    prompt: 'Choose a player to kill.',
    count: 1,
    allowSelf: true,
    notices(ctx) {
      const { state } = ctx;
      const alive = alivePlayers(state);
      const notices: Notice[] = [];
      for (const p of alive) {
        if (monkProtected(state, p.id)) {
          notices.push({
            tone: 'info',
            text: `${ctx.label(p.id)} is protected by the Monk tonight.`,
          });
        }
        if (p.characterId === 'soldier') {
          notices.push(
            abilityWorks(state, p.id)
              ? { tone: 'info', text: `${ctx.label(p.id)} is the Soldier: safe from the Demon.` }
              : {
                  tone: 'info',
                  text: `${ctx.label(p.id)} is the Soldier, but drunk or poisoned: they can die.`,
                },
          );
        }
        if (p.characterId === 'mayor' && abilityWorks(state, p.id)) {
          notices.push({
            tone: 'info',
            text: `${ctx.label(p.id)} is the Mayor: if attacked, you may choose someone else to die instead.`,
          });
        }
      }
      if (hasStorytellerCharacter(state, 'toymaker')) {
        notices.push({
          tone: 'info',
          text: "Toymaker: the Demon may choose not to attack (and must, at least once). If they don't, use Skip this step.",
        });
      }
      const heir = scarletWomanHeir(state, ctx.actor.id);
      const minions = alive.filter((p) => characterOf(p)?.team === 'minion');
      notices.push({
        tone: 'info',
        text: `If the Imp chooses themself: ${
          heir
            ? `${ctx.label(heir.id)}, the Scarlet Woman, becomes the Imp`
            : minions.length > 0
              ? `a Minion becomes the Imp (${minions.map((p) => p.name).join(' or ')})`
              : 'no Minion is alive to take over, so good wins'
        }.`,
      });
      return notices;
    },
    highlights(ctx) {
      const { state } = ctx;
      return alivePlayers(state).flatMap((p): Highlight[] => {
        if (monkProtected(state, p.id)) {
          return [{ playerId: p.id, tone: 'protected', label: 'Protected by the Monk' }];
        }
        if (p.characterId === 'soldier' && abilityWorks(state, p.id)) {
          return [{ playerId: p.id, tone: 'protected', label: 'Soldier' }];
        }
        if (p.characterId === 'mayor' && abilityWorks(state, p.id)) {
          return [{ playerId: p.id, tone: 'info', label: 'Mayor (you may bounce)' }];
        }
        if (characterOf(p)?.team === 'minion') {
          return [{ playerId: p.id, tone: 'evil', label: 'Minion' }];
        }
        return [];
      });
    },
    decisions: (ctx, [target], answers) =>
      resolveDemonKill(ctx.state, ctx.actor.id, target!, answers).decisions,
    resolve(ctx, [target], answers) {
      const kill = resolveDemonKill(ctx.state, ctx.actor.id, target!, answers);
      return { summary: kill.lines.map((l) => l.text).join(' '), events: kill.events };
    },
  },
  dayNotices(ctx) {
    const { state } = ctx;
    const alive = seatedPlayers(state).filter((p) => p.alive);
    const works = (id: string) => abilityWorks(state, id);
    // Only the ways the Demon could actually die today in this game.
    const slayer = alive.find(
      (p) => p.characterId === 'slayer' && works(p.id) && !abilityUsed(state, p.id, 'slayer'),
    );
    const gunslinger = alive.find((p) => p.characterId === 'gunslinger' && works(p.id));
    const ways = [
      !ctx.executionToday && 'executed',
      slayer && `shot by the Slayer (${slayer.name})`,
      gunslinger && `shot by the Gunslinger (${gunslinger.name})`,
    ].filter((w): w is string => Boolean(w));
    if (ways.length === 0) return [];
    const how =
      ways.length === 1 ? ways[0] : `${ways.slice(0, -1).join(', ')} or ${ways[ways.length - 1]}`;

    const heir = scarletWomanHeir(state, ctx.player.id);
    const scarletWoman = alive.find((p) => p.characterId === 'scarletwoman');
    const n = ctx.aliveNonTravellers;
    let then: string;
    if (heir) {
      then = `${ctx.label(heir.id)}, the Scarlet Woman, becomes the Demon and the game goes on (${n} alive, not counting Travellers)`;
    } else if (scarletWoman && n < SCARLET_WOMAN_MIN_ALIVE) {
      then = `good wins (only ${n} alive, so the Scarlet Woman can't take over)`;
    } else if (scarletWoman) {
      then = `good wins (the Scarlet Woman is drunk or poisoned, so she can't take over)`;
    } else {
      then = 'good wins';
    }
    return [
      {
        tone: 'info',
        text: `${ctx.label(ctx.player.id)} is the Demon: if they're ${how} today, ${then}.`,
      },
    ];
  },
};
