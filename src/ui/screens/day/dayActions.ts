import { abilityOf } from '../../../engine/selectors/status';
import { getCharacter } from '../../../data/characters';
import { possibleAlignments } from '../../../engine/selectors/registration';
import { seatedPlayers } from '../../../engine/selectors/players';
import type { SeatMark } from '../../components/PopupCircle';
import { gnomeOpportunity } from '../../../engine/day/gnome';
import { fixedNominator, exileThreshold } from '../../../engine/day/nominations';
import { proposeDayAction, type DayAction } from '../../../engine/day/actions';
import type { GameState } from '../../../engine/model/state';
import type { PlayerId } from '../../../engine/model/types';
import type { Proposal } from '../../../engine/resolution/decisions';

/** A day action being recorded: which kind, who's doing it, and who it happens to. */
export interface ActionStart {
  kind: DayAction['kind'];
  /** The dedicated Judge button already says what the ruling was. */
  verdict?: 'fail';
  /** The Slayer, Virgin, Gunslinger or Klutz doing it (for those actions). */
  actorId?: PlayerId;

  /** Who it happens to, once picked. */
  playerId?: PlayerId;
}

/** "Who was executed?" etc., for picking the player on the grimoire. */
export function pickPrompt(state: GameState, start: ActionStart): string {
  const actor = start.actorId ? (state.players[start.actorId]?.name ?? '?') : '';
  switch (start.kind) {
    case 'doomsayer':
      return 'Which living player called the Doomsayer?';
    case 'gangster':
      return 'Which Gangster wants a deal?';
    case 'beggar':
      return 'Who offered their unused vote token?';
    case 'cacklejack':
      return 'Who did the Cacklejack choose for “Not Me”?';
    case 'gnome': {
      const amigo = start.actorId && gnomeOpportunity(state, start.actorId)?.amigo;
      return amigo
        ? `Who nominated ${amigo.name}, ${actor}’s amigo?`
        : `Who nominated ${actor}’s amigo?`;
    }
    case 'execute':
      return 'Who was executed?';
    case 'exile':
      return `Who faces exile? ${exileThreshold(state)} supporters needed. Everyone can support once, even the dead. No tokens spent.`;
    case 'slayer':
      return `Who did ${actor} (Slayer) choose?`;
    case 'virgin':
      return `Who nominated ${actor} (Virgin)?`;
    case 'gunslinger':
      return `Who did ${actor} (Gunslinger) shoot? It must be someone who voted in the first vote.`;
    case 'witch':
      return 'Who nominated while cursed by the Witch?';
    case 'klutz':
      return `Who did ${actor} (Klutz) choose?`;
    case 'moonchild':
      return `Who did ${actor} (Moonchild) choose?`;

    case 'judge':
      if (start.verdict === 'fail') return `Whose execution did ${actor} (Judge) block?`;
      return `Who was nominated, for ${actor} (Judge) to rule on?`;
    case 'death':
      return 'Who died?';
    case 'leave':
      return 'Who left the game?';
  }
}

/** The pop-up's title once the player is picked, e.g. "Mia nominates Luca (Virgin)". */
export function actionTitle(state: GameState, start: ActionStart, playerId: PlayerId): string {
  const actor = start.actorId ? (state.players[start.actorId]?.name ?? '?') : '';
  const name = state.players[playerId]?.name ?? '?';
  switch (start.kind) {
    case 'doomsayer':
      return `${name} called the Doomsayer`;
    case 'gangster':
      return `${actor}’s Gangster deal`;
    case 'beggar':
      return `${name} gives ${actor} a vote token`;
    case 'cacklejack':
      return `Mark ${name} “Not Me”`;
    case 'gnome':
      return `${actor} (Gnome) tries to kill ${name}`;
    case 'execute':
      return `Execute ${name}`;
    case 'exile':
      return `Exile ${name}`;
    case 'slayer':
      return `${actor} (Slayer) chooses ${name}`;
    case 'virgin':
      return `${fixedNominator(state, start.actorId)?.byStoryteller ? 'Storyteller' : name} nominates ${actor} (Virgin)`;
    case 'gunslinger':
      return `${actor} (Gunslinger) shoots ${name}`;
    case 'witch':
      return `${name} nominates while cursed (Witch)`;
    case 'klutz':
      return `${actor} (Klutz) chooses ${name}`;
    case 'moonchild':
      return `${actor} (Moonchild) chooses ${name}`;

    case 'judge':
      return start.verdict === 'fail'
        ? `Judge blocks execution of ${name}`
        : `Judge’s ruling on ${name}`;
    case 'death':
      return `${name} dies`;
    case 'leave':
      return `${name} leaves the game`;
  }
}

export function toAction(start: ActionStart, playerId: PlayerId): DayAction {
  const actorId = start.actorId ?? '';
  switch (start.kind) {
    case 'gangster':
    case 'beggar':
    case 'cacklejack':
    case 'gnome':
      return { kind: start.kind, actorId, playerId };
    case 'execute':
    case 'doomsayer':
    case 'exile':
    case 'witch':
    case 'death':
    case 'leave':
      return { kind: start.kind, playerId };
    case 'klutz':
      return { kind: 'klutz', klutzId: actorId, chosenId: playerId };
    case 'moonchild':
      return { kind: 'moonchild', moonchildId: actorId, chosenId: playerId };
    case 'slayer':
      return { kind: 'slayer', slayerId: actorId, targetId: playerId };
    case 'virgin':
      return { kind: 'virgin', virginId: actorId, nominatorId: playerId };
    case 'gunslinger':
      return { kind: 'gunslinger', gunslingerId: actorId, targetId: playerId };

    case 'judge':
      return {
        kind: 'judge',
        judgeId: actorId,
        playerId,
        ...(start.verdict && { verdict: start.verdict }),
      };
  }
}

/** A preview, for greying out players and labelling actions (ids don't matter here). */
export function preview(state: GameState, start: ActionStart, playerId: PlayerId): Proposal {
  return proposeDayAction(state, toAction(start, playerId), {}, () => 'preview');
}

/** A few words on what an action would do, e.g. "Mia dies" or "Nothing happens". */
export function outcomeHint(state: GameState, proposal: Proposal): string {
  if (proposal.decisions.length > 0) return 'Your call';
  const name = (id: PlayerId) => state.players[id]?.name ?? '?';
  const parts: string[] = [];
  for (const e of proposal.events) {
    if (e.type === 'Executed') {
      parts.push(
        state.players[e.playerId]?.alive
          ? `${name(e.playerId)} is executed`
          : 'Counts as the execution (already dead)',
      );
    }
    if (e.type === 'MoonchildChose')
      parts.push(
        e.good === undefined
          ? 'Check tonight'
          : e.good
            ? 'Good · check for a death tonight'
            : 'Evil · safe from the Moonchild',
      );
    if (e.type === 'TravellerLeft') parts.push('Remove from circle');
    if (e.type === 'VoteTokenGiven') parts.push('Transfer vote token');
    if (e.type === 'PlayerDied' || (e.type === 'Exiled' && !e.survived))
      parts.push(`${name(e.playerId)} dies`);
    if (e.type === 'CharacterChanged') parts.push(`${name(e.playerId)} becomes the Demon`);
  }
  if (proposal.win) parts.push(`${proposal.win.winner === 'good' ? 'good' : 'evil'} wins`);
  if (parts.length > 0) return capitalise(parts.join(', '));
  const usedUp = proposal.events.some(
    (e) => e.type === 'ReminderAdded' && e.label === 'No Ability',
  );
  return usedUp ? "Nothing happens, but it's used up" : 'Nothing happens';
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
export function variableRegistrations(state: GameState, allowed: (id: string) => boolean) {
  return seatedPlayers(state).filter(
    (p) => allowed(p.id) && possibleAlignments(state, p).length > 1,
  );
}
export function registrationMarks(state: GameState, allowed: (id: string) => boolean): SeatMark[] {
  return variableRegistrations(state, allowed).map((p) => {
    const role = getCharacter(abilityOf(state, p)!).name;
    return {
      id: p.id,
      label: role + ' · May register as either team',
      kind: 'variable',
      ribbon: role,
    };
  });
}
