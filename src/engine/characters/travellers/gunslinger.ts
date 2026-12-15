import type { CharacterModule } from '../types';
import { firstVote, gunslingerCanShoot } from '../../day/nominations';
import { note, strong, who } from '../../day/note';
import { whatHappens } from '../../day/outcome';
import type { GameEvent } from '../../model/events';
import { isDemon } from '../../resolution/death';
import { seatedPlayers } from '../../selectors/players';
import { usesLeft } from '../../selectors/status';

/**
 * "Each day, after the 1st vote has been tallied, you may choose a player that voted: they die."
 * One moment a day, straight after the first vote. Where votes are recorded, the note shows then
 * and goes when the next nomination starts. Elsewhere it shows from the start of nominations, with
 * a link for when they let the moment pass. See docs/RULES_TROUBLE_BREWING.md (Travellers).
 */
export const gunslinger: CharacterModule = {
  id: 'gunslinger',
  dayNoticesWhen: 'nominations',
  dayNotices: (ctx) => {
    const { state, player } = ctx;
    if (!gunslingerCanShoot(state, player.id)) return [];
    const vote = state.phase.kind === 'day' ? firstVote(state, state.phase.day) : undefined;
    const nominee = vote ? state.players[vote.nomineeId] : undefined;
    const demons = seatedPlayers(state).filter((p) => p.alive && isDemon(p));
    const shots = demons.map(
      (demon) => note` If it's ${who(demon)}, ${whatHappens(state, demon, 'gunslinger')}.`,
    );
    const left = usesLeft(state, player.id, 'gunslinger');
    const twice = left > 1 ? ' (twice: the Barista)' : '';
    const parts = nominee
      ? note`Now, before the next nomination, ${who(player)} may choose a player who voted on ${who(nominee)}${twice}: ${strong('they die')}. Once the next nomination starts, they can't today.${shots.flat()}`
      : note`Straight after the first vote is tallied, ${who(player)} may choose a player who voted${twice}: ${strong('they die')}. Whether they do or not, they can't later today.${shots.flat()}`;
    // Where votes aren't recorded, the Storyteller says when the moment has passed.
    const passed = (newId: () => string): GameEvent[] =>
      Array.from({ length: left }, () => ({
        type: 'ReminderAdded',
        reminderId: newId(),
        playerId: player.id,
        label: 'No Ability',
        sourceCharacterId: 'gunslinger',
        sourcePlayerId: null,
        expires: 'dusk',
      }));
    return [
      {
        tone: 'info',
        parts,
        act: { label: 'Gunslinger shot', kind: 'gunslinger' as const, actorId: player.id },
        ...(vote === undefined && { mark: { label: 'Didn’t shoot', events: passed } }),
      },
    ];
  },
};
