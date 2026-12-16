import {
  canNominate,
  nominationsOn,
  theBlock,
  voteCount,
  votesWeighted,
  workingVoudon,
} from '../../../engine/day/nominations';
import { votesToPutOnBlock } from '../../../engine/day/votes';
import type { GameState, Nomination } from '../../../engine/model/state';
import type { PlayerId } from '../../../engine/model/types';

/**
 * Recording nominations as they happen. It's all public, so it's safe with the grimoire hidden:
 * nothing here gives away who's who. What it means for tonight is worked out behind the scenes.
 */

/** Recording a nomination: who nominated, who they nominated, then whose hands went up. */
export type Nominating =
  | { step: 'nominator' }
  | { step: 'nominee'; nominatorId: PlayerId }
  | { step: 'vote'; nominationId: string };

/** Above the circle: start a nomination. */
export function NominationsBar({
  state,
  day,
  onStart,
}: {
  state: GameState;
  day: number;
  onStart: () => void;
}) {
  const someoneCanNominate = state.seating.some((id) => canNominate(state, id, day));
  return (
    <section className="card nominations-bar">
      <strong className="grow">Nominations</strong>
      <button
        className="primary"
        onClick={onStart}
        disabled={!someoneCanNominate}
        style={{ opacity: someoneCanNominate ? 1 : 0.5 }}
      >
        + Nomination
      </button>
    </section>
  );
}

/** Below the circle (so a new one never moves the seats): today's so far, tap one to change it. */
export function NominationList({
  state,
  day,
  nominating,
  onOpen,
}: {
  state: GameState;
  day: number;
  nominating: Nominating | null;
  onOpen: (nomination: Nomination) => void;
}) {
  const today = nominationsOn(state, day);
  if (today.length === 0) return null;
  const name = (id: PlayerId) => state.players[id]?.name ?? '?';
  const block = theBlock(state, day);
  return (
    <ul className="nomination-list">
      {today.map((n) => {
        const open = nominating?.step === 'vote' && nominating.nominationId === n.id;
        return (
          <li key={n.id}>
            <button
              className={`nomination-row${open ? ' selected' : ''}`}
              aria-pressed={open}
              onClick={() => onOpen(n)}
            >
              <span className="grow">
                {name(n.nominatorId)} → <strong>{name(n.nomineeId)}</strong>
              </span>
              {block?.nomineeId === n.nomineeId &&
                n.afterExecution === today.at(-1)?.afterExecution && (
                  <span className="nomination-block">On the block</span>
                )}
              <span className="muted">{plural(voteCount(state, n), 'vote')}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** In place of the bar while someone is being picked, or hands are going up. */
export function NominationBanner({
  state,
  day,
  nominating,
  onDone,
  onRemove,
}: {
  state: GameState;
  day: number;
  nominating: Nominating;
  onDone: () => void;
  onRemove: (nominationId: string) => void;
}) {
  const name = (id: PlayerId) => state.players[id]?.name ?? '?';
  if (nominating.step === 'nominator') {
    return (
      <div className="pick-banner">
        <span className="grow">Who is nominating? Tap them.</span>
        <button onClick={onDone}>Cancel</button>
      </div>
    );
  }
  if (nominating.step === 'nominee') {
    return (
      <div className="pick-banner">
        <span className="grow">{name(nominating.nominatorId)} nominates who? Tap them.</span>
        <button onClick={onDone}>Cancel</button>
      </div>
    );
  }
  const nomination = state.nominations.find((n) => n.id === nominating.nominationId);
  if (!nomination) return null;
  // Counting the Bureaucrat's or Thief's player differently as their hand goes up would show
  // who they chose: hands now, votes once it's done.
  const hands = votesWeighted(state);
  return (
    <div className="pick-banner vote-banner">
      <div className="grow">
        Voting on {name(nomination.nomineeId)}:{' '}
        <strong className="vote-count">
          {hands
            ? plural(nomination.voterIds.length, 'hand')
            : plural(voteCount(state, nomination), 'vote')}
        </strong>
        <span className="action-hint">{voteHint(state, day, nomination)}</span>
      </div>
      <div className="vote-banner-actions">
        <button className="primary" onClick={onDone}>
          Done
        </button>
        <button className="link-button" onClick={() => onRemove(nomination.id)}>
          Remove
        </button>
      </div>
    </div>
  );
}

/** How many votes this nominee needs, given who's on the block so far. */
function voteHint(state: GameState, day: number, nomination: Nomination): string {
  const name = (id: PlayerId) => state.players[id]?.name ?? '?';
  const others = {
    ...state,
    nominations: state.nominations.filter((n) => n.id !== nomination.id),
  };
  const block = theBlock(others, day);
  const need = !block
    ? `${workingVoudon(state) ? 1 : votesToPutOnBlock(state)} to go on the block.`
    : block.nomineeId
      ? `${block.votes + 1} to replace ${name(block.nomineeId)}, ${block.votes} ties.`
      : `${block.votes} are tied: ${block.votes + 1} to go on the block.`;
  const weighted = votesWeighted(state)
    ? ' The Bureaucrat’s and Thief’s players’ votes count as theirs do once you tap Done.'
    : '';
  return `Tap each hand that goes up. ${need}${weighted}`;
}

function plural(count: number, word: string): string {
  return `${count} ${count === 1 || count === -1 ? word : `${word}s`}`;
}
