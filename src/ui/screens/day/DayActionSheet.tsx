import { useEffect, useRef, useState } from 'react';
import { newId } from '../../../app/ids';
import { proposeDayAction, type DayAction } from '../../../engine/day/actions';
import type { PlayerId } from '../../../engine/model/types';
import { allAnswered, type Answers } from '../../../engine/resolution/decisions';
import { DecisionList } from '../../components/DecisionList';
import { GrimoireView } from '../../components/GrimoireView';
import { useGame } from '../../useGame';

/** A day action waiting for its player: which kind, and who's already known. */
export type DayActionKind = DayAction['kind'];

export interface ActionStart {
  kind: DayActionKind;
  /** The Slayer, Virgin or Gunslinger doing it (for those actions). */
  actorId?: PlayerId;
  /** Already chosen (e.g. the Storyteller tapped the seat first). */
  playerId?: PlayerId;
}

/**
 * Records something that happened by day. The Storyteller taps who it happened to, reads what
 * the app thinks follows (answering any ★ questions), then confirms. Nothing is recorded until
 * then.
 */
export function DayActionSheet({ start, onClose }: { start: ActionStart; onClose: () => void }) {
  const { state, dispatch } = useGame();
  const [playerId, setPlayerId] = useState<PlayerId | null>(start.playerId ?? null);
  const [answers, setAnswers] = useState<Answers>({});
  const outcomeRef = useRef<HTMLDivElement>(null);
  // Once someone is picked, bring what happens into view (the circle fills the screen).
  useEffect(() => {
    if (playerId) outcomeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [playerId]);
  const name = (id: PlayerId | undefined) => (id ? state.players[id]?.name : undefined) ?? '?';
  const { title, prompt } = TEXT[start.kind](name(start.actorId));

  const pick = (id: PlayerId) => {
    setPlayerId(id);
    setAnswers({});
  };

  const action = playerId ? toAction(start, playerId) : null;
  const proposal = action ? proposeDayAction(state, action, answers, newId) : null;
  const ready = proposal && !proposal.blocked && allAnswered(proposal.decisions, answers);

  const confirm = (endGame: boolean) => {
    if (!proposal || !ready) return;
    const events = [...proposal.events];
    if (endGame && proposal.win) events.push({ type: 'GameEnded', ...proposal.win });
    if (events.length > 0) dispatch(...events);
    onClose();
  };

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="overlay-header">
        <div className="grow" style={{ fontWeight: 600 }}>
          {title}
        </div>
        <button onClick={onClose}>Cancel</button>
      </div>
      <div className="overlay-body">
        <p style={{ margin: 0 }}>
          {playerId ? `${prompt} ${name(playerId)}` : `${prompt} Tap them.`}
        </p>
        <GrimoireView state={state} bluffs="none" onPlayerTap={pick} selectedId={playerId} />

        <div ref={outcomeRef} />
        {proposal?.blocked && <p className="notice warning">{proposal.blocked}</p>}
        {proposal && !proposal.blocked && (
          <>
            <DecisionList
              decisions={proposal.decisions}
              answers={answers}
              onAnswer={(id, value) => setAnswers({ ...answers, [id]: value })}
            />
            {proposal.lines.map((line, i) => (
              <p key={i} className={`notice ${line.tone}`}>
                {line.text}
              </p>
            ))}
            {ready && proposal.win && (
              <>
                <p className="notice warning">
                  {proposal.win.winner === 'good' ? 'Good wins' : 'Evil wins'}:{' '}
                  {proposal.win.reason}
                </p>
                <button className="primary" onClick={() => confirm(true)}>
                  Confirm and end the game ({proposal.win.winner} wins)
                </button>
                <button onClick={() => confirm(false)}>Confirm, but keep playing</button>
              </>
            )}
            {ready && !proposal.win && (
              <button className="primary" onClick={() => confirm(false)}>
                {proposal.events.length > 0 ? 'Confirm' : 'OK (nothing to record)'}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const TEXT: Record<DayActionKind, (actor: string) => { title: string; prompt: string }> = {
  execute: () => ({ title: 'Execution', prompt: 'Who was executed?' }),
  exile: () => ({ title: 'Exile', prompt: 'Which Traveller is exiled?' }),
  slayer: (actor) => ({ title: 'Slayer shot', prompt: `Who did ${actor} choose?` }),
  virgin: (actor) => ({ title: 'Virgin nominated', prompt: `Who nominated ${actor}?` }),
  gunslinger: (actor) => ({ title: 'Gunslinger shot', prompt: `Who did ${actor} shoot?` }),
  death: () => ({ title: 'Player died', prompt: 'Who died?' }),
};

function toAction(start: ActionStart, playerId: PlayerId): DayAction {
  const actorId = start.actorId ?? '';
  switch (start.kind) {
    case 'execute':
    case 'exile':
    case 'death':
      return { kind: start.kind, playerId };
    case 'slayer':
      return { kind: 'slayer', slayerId: actorId, targetId: playerId };
    case 'virgin':
      return { kind: 'virgin', virginId: actorId, nominatorId: playerId };
    case 'gunslinger':
      return { kind: 'gunslinger', gunslingerId: actorId, targetId: playerId };
  }
}
