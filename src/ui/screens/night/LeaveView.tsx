import { useState } from 'react';
import { newId } from '../../../app/ids';
import type { PlayerId } from '../../../engine/model/types';
import { allAnswered, type Answers } from '../../../engine/resolution/decisions';
import { proposeLeave } from '../../../engine/resolution/leave';
import { DecisionList } from '../../components/DecisionList';
import { useGame } from '../../useGame';
import { RichText } from '../../components/RichText';

/**
 * A player has to leave during the night: what happens (they're dead from now on), any ★
 * question, and confirm. Their remaining steps tonight drop out of the night.
 */
export function LeaveView({ playerId, onDone }: { playerId: PlayerId; onDone: () => void }) {
  const { state, dispatch } = useGame();
  const [answers, setAnswers] = useState<Answers>({});
  const proposal = proposeLeave(state, playerId, answers, newId);
  const ready = !proposal.blocked && allAnswered(proposal.decisions, answers);
  const side = proposal.win?.winner === 'good' ? 'good' : 'evil';
  const name = state.players[playerId]?.name ?? '?';

  const confirm = () => {
    if (!ready) return;
    dispatch(
      ...proposal.events,
      ...(proposal.win ? [{ type: 'GameEnded' as const, ...proposal.win }] : []),
    );
    onDone();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <strong>{name} leaves the game?</strong>
      {proposal.blocked && <p className="notice warning">{proposal.blocked}</p>}
      <DecisionList
        state={state}
        decisions={proposal.decisions}
        answers={answers}
        onAnswer={(id, value) => setAnswers({ ...answers, [id]: value })}
      />
      {proposal.lines.map((line, i) => (
        <p key={i} className={`notice ${line.tone}`}>
          <RichText text={line.text} state={state} terms />
        </p>
      ))}
      {ready && proposal.win && (
        <p className="notice warning">
          This ends the game: {side} wins. <RichText text={proposal.win.reason} state={state} />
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
            {proposal.win ? `Confirm: ${side} wins` : 'Confirm: they leave'}
          </button>
        )}
      </div>
    </div>
  );
}
