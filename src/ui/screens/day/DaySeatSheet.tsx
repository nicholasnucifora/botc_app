import { useState } from 'react';
import { getCharacter } from '../../../data/characters';
import { dayActors } from '../../../engine/day/actions';
import type { PlayerId } from '../../../engine/model/types';
import {
  characterOf,
  characterSummary,
  isTraveller,
  playerLabel,
} from '../../../engine/selectors/players';
import { impairment, remindersOn } from '../../../engine/selectors/status';
import { CharacterToken } from '../../components/CharacterToken';
import { useGame } from '../../useGame';
import type { ActionStart } from './DayActionSheet';

/**
 * A player tapped on the Day screen: who they are, what's on them, and what can happen to them.
 * Each action opens the same confirm step as the action buttons, with them already picked.
 */
export function DaySeatSheet({
  playerId,
  onAction,
  onClose,
}: {
  playerId: PlayerId;
  onAction: (start: ActionStart) => void;
  onClose: () => void;
}) {
  const { state, dispatch } = useGame();
  const [reviving, setReviving] = useState(false);
  const player = state.players[playerId];
  if (!player) return null;
  const def = characterOf(player);
  const believed = player.believedCharacterId ? getCharacter(player.believedCharacterId) : def;
  const actors = dayActors(state);
  const traveller = isTraveller(player);
  const why = impairment(state, player.id);
  const reminders = remindersOn(state, player.id);
  const act = (start: Omit<ActionStart, 'playerId'>) => onAction({ ...start, playerId });

  const actions: Array<{ label: string; start: Omit<ActionStart, 'playerId'> }> = [];
  if (!traveller) actions.push({ label: 'Executed', start: { kind: 'execute' } });
  if (traveller && player.alive) actions.push({ label: 'Exiled', start: { kind: 'exile' } });
  if (actors.slayer && player.id !== actors.slayer.id) {
    actions.push({
      label: `Chosen by the Slayer (${actors.slayer.name})`,
      start: { kind: 'slayer', actorId: actors.slayer.id },
    });
  }
  if (actors.virgin && player.alive) {
    actions.push({
      label: `Nominated the Virgin (${actors.virgin.name})`,
      start: { kind: 'virgin', actorId: actors.virgin.id },
    });
  }
  if (actors.gunslinger && player.alive) {
    actions.push({
      label: `Shot by the Gunslinger (${actors.gunslinger.name})`,
      start: { kind: 'gunslinger', actorId: actors.gunslinger.id },
    });
  }
  if (player.alive) actions.push({ label: 'Died (another way)', start: { kind: 'death' } });

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={player.name}>
      <div className="overlay-header">
        <div className="grow" style={{ fontWeight: 600 }}>
          {playerLabel(state, player.id)}
        </div>
        <button onClick={onClose}>Close</button>
      </div>
      <div className="overlay-body">
        <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
          {believed && <CharacterToken character={believed} size={64} />}
          <div className="grow" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <strong>{characterSummary(player)}</strong>
            {def && <span className="muted">{(believed ?? def).ability}</span>}
          </div>
        </div>
        {!player.alive && <p className="notice info">Dead.</p>}
        {why && player.alive && (
          <p className="notice warning">{why.replace("they're", 'They are')}.</p>
        )}
        {reminders.length > 0 && (
          <p className="notice info">
            Reminders:{' '}
            {reminders
              .map((r) => `${r.label} (${getCharacter(r.sourceCharacterId).name})`)
              .join(', ')}
          </p>
        )}

        <div className="section-title">What happened?</div>
        <div className="list">
          {actions.map((a) => (
            <button key={a.label} className="list-button" onClick={() => act(a.start)}>
              {a.label}
            </button>
          ))}
        </div>

        {!player.alive &&
          (reviving ? (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span>
                Mark {player.name} as alive again? Only for fixing a mistake: Undo is usually
                better.
              </span>
              <div className="row">
                <button className="grow" onClick={() => setReviving(false)}>
                  Keep dead
                </button>
                <button
                  className="grow primary"
                  onClick={() => {
                    dispatch({ type: 'PlayerRevived', playerId: player.id });
                    onClose();
                  }}
                >
                  Alive again
                </button>
              </div>
            </div>
          ) : (
            <button className="danger-text" onClick={() => setReviving(true)}>
              Mark alive again (fix a mistake)
            </button>
          ))}
      </div>
    </div>
  );
}
