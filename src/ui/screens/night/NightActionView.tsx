import { proposeTinkerDeath } from '../../../engine/characters/bmr/tinker';
import { useState } from 'react';
import { newId } from '../../../app/ids';
import type { PlayerId } from '../../../engine/model/types';
import { allAnswered, type Answers } from '../../../engine/resolution/decisions';
import { proposeLeave } from '../../../engine/resolution/leave';
import { DecisionList } from '../../components/DecisionList';
import { useGame } from '../../useGame';
import { RichText } from '../../components/RichText';

/** Leaving ignores protection. Choosing a Tinker death checks it before confirmation. */
export type NightInterruption = { kind: 'leave' | 'tinker'; playerId: PlayerId };
export function NightActionView({
  action,
  onDone,
}: {
  action: NightInterruption;
  onDone: () => void;
}) {
  const { playerId, kind } = action;
  const tinker = kind === 'tinker';
  const { state, dispatch } = useGame();
  const [answers, setAnswers] = useState<Answers>({});
  const proposal = (tinker ? proposeTinkerDeath : proposeLeave)(state, playerId, answers, newId);
  const ready = !proposal.blocked && allAnswered(proposal.decisions, answers);
  const side = proposal.win?.winner === 'good' ? 'good' : 'evil';
  const name = state.players[playerId]?.name ?? '?';

  const confirm = () => {
    if (!ready) return;
    if (proposal.events.length || proposal.win)
      dispatch(
        ...proposal.events,
        ...(proposal.win ? [{ type: 'GameEnded' as const, ...proposal.win }] : []),
      );
    onDone();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <strong>{tinker ? `Use the Tinker ability on ${name}?` : `${name} leaves the game?`}</strong>
      {tinker && !proposal.blocked && (
        <span className="muted">Announce any death at dawn. Keep the cause private.</span>
      )}
      {proposal.blocked && <p className="notice warning">{proposal.blocked}</p>}
      <DecisionList
        state={state}
        decisions={proposal.decisions}
        answers={answers}
        onAnswer={(id, value) => setAnswers({ ...answers, [id]: value })}
      />
      {proposal.lines.map((line, i) => (
        <p key={i} className={`notice ${line.tone}`}>
          <RichText text={line.text} state={state} />
        </p>
      ))}
      {ready && proposal.win && (
        <p className="notice warning">
          {tinker ? 'Consider leaving the result to the players. ' : ''}This ends the game: {side}{' '}
          wins. <RichText text={proposal.win.reason} state={state} />
        </p>
      )}
      <div className="row">
        <button className="grow" onClick={onDone}>
          Back
        </button>
        {!proposal.blocked && (
          <button
            className="grow primary"
            disabled={!ready}
            style={{ opacity: ready ? 1 : 0.5 }}
            onClick={confirm}
          >
            {proposal.win
              ? `Confirm: ${side} wins`
              : tinker
                ? proposal.events.length
                  ? 'Confirm Tinker'
                  : 'Done'
                : 'Confirm: they leave'}
          </button>
        )}
      </div>
    </div>
  );
}
