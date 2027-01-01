import type { ComponentType } from 'react';
import type { GameState } from '../../../engine/model/state';
import { gnomeOpportunity } from '../../../engine/day/gnome';
import { variableRegistrations, registrationMarks } from './dayActions';
import { seatedPlayers, appearsAlive } from '../../../engine/selectors/players';
import type { CircleOptions, SeatMark } from '../../components/PopupCircle';
import { pickPrompt, preview, type ActionStart } from './dayActions';

export function RegistrationKey({
  state,
  allowed,
}: {
  state: GameState;
  allowed: (id: string) => boolean;
}) {
  const players = variableRegistrations(state, allowed);
  if (!players.length) return null;
  return (
    <p className="registration-key">
      {players.map((p) => p.name).join(' and ')} may register as either team. You decide.
    </p>
  );
}
export function ActionPicker({
  state,
  start,
  choose,
  Circle,
}: {
  state: GameState;
  start: ActionStart;
  choose: (id: string) => void;
  Circle: ComponentType<CircleOptions>;
}) {
  const actor = start.actorId && state.players[start.actorId];
  const amigo =
    start.kind === 'gnome' && actor ? gnomeOpportunity(state, actor.id)?.amigo : undefined;
  const nominee = start.kind === 'virgin' ? actor : amigo;
  const allowed = (id: string) => !preview(state, start, id).blocked;
  const marks: SeatMark[] = [];
  if (actor && start.kind === 'virgin')
    marks.push({ id: actor.id, kind: 'target', label: 'Virgin nominated', ribbon: 'Virgin' });
  if (actor && amigo)
    marks.push(
      { id: actor.id, kind: 'by', label: 'Gnome', ribbon: 'Gnome' },
      { id: amigo.id, kind: 'target', label: 'Amigo', ribbon: 'Amigo' },
    );
  if (start.kind === 'doomsayer') marks.push(...registrationMarks(state, allowed));
  return (
    <>
      {!nominee && <p>{pickPrompt(state, start)}</p>}
      <Circle
        players={seatedPlayers(state).map((p) => ({ ...p, alive: appearsAlive(p) }))}
        allowed={allowed}
        choose={choose}
        marks={marks}
      >
        {nominee && (
          <div className="pick-question">
            Who nominated <strong className="target">{nominee.name}?</strong>
          </div>
        )}
      </Circle>
      {amigo && (
        <p>
          Only if the Gnome spoke up before voting. The vote on {amigo.name} still goes ahead unless
          the game ends.
        </p>
      )}
      {start.kind === 'doomsayer' && <RegistrationKey state={state} allowed={allowed} />}
    </>
  );
}
