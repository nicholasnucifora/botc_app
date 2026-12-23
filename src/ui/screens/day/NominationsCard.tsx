import {
  canNominate,
  nominationsOn,
  theBlock,
  voteCount,
  votesWeighted,
} from '../../../engine/day/nominations';
import { changedDuringVote, voteTargets } from '../../../engine/day/votes';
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

const VOUDON_VOTERS = 'Only the Voudon and dead players can vote.';

/** Public voting rules and the current result, even with the grimoire hidden. */
export function VoteLine({
  state,
  block,
}: {
  state: GameState;
  block: ReturnType<typeof theBlock>;
}) {
  const targets = voteTargets(state, block);
  const name = block?.nomineeId ? state.players[block.nomineeId]?.name : null;
  if (!targets) {
    return (
      <p className="vote-line">
        <strong>{VOUDON_VOTERS}</strong> No vote tokens needed.{' '}
        {!block ? (
          'The highest total wins. A tie means no execution.'
        ) : name ? (
          <strong>
            {name} is on the block with {plural(block.votes, 'vote')}.
          </strong>
        ) : (
          <strong>Tied on {plural(block.votes, 'vote')}. No execution.</strong>
        )}
      </p>
    );
  }
  if (block) {
    return (
      <p className="vote-line">
        {name ? (
          <>
            <strong>{name} is on the block</strong> with {plural(block.votes, 'vote')}.{' '}
            <strong>{targets.needed}</strong> replaces them
            {targets.tie !== null && `, ${targets.tie} ties`}.
          </>
        ) : (
          <>
            <strong>Tied on {plural(block.votes, 'vote')}:</strong> nobody is on the block.{' '}
            <strong>{targets.needed}</strong> puts someone on it.
          </>
        )}
      </p>
    );
  }
  return (
    <p className="vote-line">
      {targets.alive} alive
      {targets.travellers > 0 && `, including ${plural(targets.travellers, 'Traveller')}`}.{' '}
      <strong>{plural(targets.needed, 'vote')}</strong> to put someone on the block. More votes
      replace them. A tie means no execution.
    </p>
  );
}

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
  const block = nominating?.step === 'vote' ? null : theBlock(state, day);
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
              <span className="muted">
                {open && votesWeighted(state, n)
                  ? plural(n.voterIds.length, 'hand')
                  : plural(voteCount(state, n), 'vote')}
              </span>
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
  const hands = votesWeighted(state, nomination);
  return (
    <div className="pick-banner vote-banner">
      <div className="grow">
        Voting on {name(nomination.nomineeId)}:{' '}
        <strong className="vote-count">
          {hands
            ? plural(nomination.voterIds.length, 'hand')
            : plural(voteCount(state, nomination), 'vote')}
        </strong>
        <span className="action-hint">
          {voteHint(state, day, nomination)}
          {changeHint(state, nomination)}
        </span>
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

function changeHint(state: GameState, nomination: Nomination) {
  const change = changedDuringVote(state, nomination);
  if (!change) return '';
  return change === 'arrival'
    ? ' New arrivals vote from the next nomination.'
    : ' This count keeps the rules from the first hand.';
}

/** How many votes this nominee needs, given who's on the block so far. */
function voteHint(state: GameState, day: number, nomination: Nomination): string {
  const name = (id: PlayerId) => state.players[id]?.name ?? '?';
  const others = {
    ...state,
    nominations: state.nominations.filter((n) => n.id !== nomination.id),
  };
  const block = theBlock(others, day);
  const weighted = votesWeighted(state, nomination) ? ' Tap Done for the weighted total.' : '';
  const targets = voteTargets(state, block, nomination);
  if (!targets) return `${VOUDON_VOTERS} Tap each hand that goes up.${weighted}`;
  const need = !block
    ? `${targets.needed} to go on the block.`
    : block.nomineeId
      ? `${targets.needed} to replace ${name(block.nomineeId)}${targets.tie === null ? '' : `, ${targets.tie} ties`}.`
      : `Tied on ${block.votes}. ${targets.needed} to go on the block.`;
  return `Tap each hand that goes up. ${need}${weighted}`;
}

function plural(count: number, word: string): string {
  return `${count} ${count === 1 || count === -1 ? word : `${word}s`}`;
}
