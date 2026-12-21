import { useState } from 'react';
import { newId } from '../../../app/ids';
import { proposeDayAction } from '../../../engine/day/actions';
import type { PlayerId } from '../../../engine/model/types';
import { allAnswered, type Answers } from '../../../engine/resolution/decisions';
import { DecisionList } from '../../components/DecisionList';
import { useGame } from '../../useGame';
import { actionTitle, toAction, type ActionStart } from './dayActions';
import { RichText } from '../../components/RichText';

/**
 * What a day action would do, for the Storyteller to read (answering any ★ question) before
 * confirming. If the game is won, confirming ends it.
 */
export function ProposalView({
  start,
  playerId,
  onBack,
  onDone,
}: {
  start: ActionStart;
  playerId: PlayerId;
  onBack: () => void;
  onDone: () => void;
}) {
  const { state, dispatch } = useGame();
  const [answers, setAnswers] = useState<Answers>({});
  const proposal = proposeDayAction(state, toAction(start, playerId), answers, newId);
  const ready = !proposal.blocked && allAnswered(proposal.decisions, answers);
  const side = proposal.win?.winner === 'good' ? 'good' : 'evil';

  const confirm = () => {
    if (!ready) return;
    const events = [...proposal.events];
    if (proposal.win) events.push({ type: 'GameEnded', ...proposal.win });
    if (events.length > 0) dispatch(...events);
    onDone();
  };

  return (
    <>
      <strong>
        <RichText text={actionTitle(state, start, playerId)} state={state} />
      </strong>
      {proposal.blocked && <p className="notice warning">{proposal.blocked}</p>}
      {!proposal.blocked && (
        <>
          <DecisionList
            state={state}
            decisions={proposal.decisions}
            answers={answers}
            onAnswer={(id, value) => {
              if (start.kind === 'doomsayer' && answers[id] !== value) {
                // Changing the caller's registration or victim can invalidate later choices.
                const earlier = proposal.decisions.slice(
                  0,
                  proposal.decisions.findIndex((d) => d.id === id),
                );
                setAnswers({
                  ...Object.fromEntries(earlier.map((d) => [d.id, answers[d.id]!])),
                  [id]: value,
                });
              } else setAnswers({ ...answers, [id]: value });
            }}
          />
          {proposal.lines.map((line, i) => (
            <p key={i} className={`notice ${line.tone}`}>
              <RichText text={line.text} state={state} />
            </p>
          ))}
          {ready && proposal.win && (
            <p className="notice warning">
              This ends the game: {side} wins. <RichText text={proposal.win.reason} state={state} />
            </p>
          )}
        </>
      )}
      <div className="row">
        <button className="grow" onClick={onBack}>
          Back
        </button>
        {!proposal.blocked && (
          <button
            className="grow primary"
            onClick={confirm}
            disabled={!ready}
            style={{ opacity: ready ? 1 : 0.5 }}
          >
            {proposal.win
              ? `Confirm: ${side} wins`
              : proposal.events.length > 0 || !ready
                ? 'Confirm'
                : 'OK'}
          </button>
        )}
      </div>
    </>
  );
}
