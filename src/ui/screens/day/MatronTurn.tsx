import { useSwapMotion } from '../../components/useSwapMotion';
import { hiddenIdentities } from '../../../engine/selectors/storyteller';
import { useEffect } from 'react';
import { useNavigation } from '../../../app/navigation';
import { matronLimit, matronPlan, canMoveSeat } from '../../../engine/day/matron';
import { note, who } from '../../../engine/day/note';
import { NoteParts } from '../../components/NoteParts';
import { useGame } from '../../useGame';
import { PlayerMode } from '../night/PlayerMode';
import { PhoneHolders } from '../night/phoneHolders';
import { TownSquare } from './TownSquare';
import type { MatronDraft } from './matronDraft';

/** Only the public town square and the player's own choices are mounted during handoff. */
export function MatronTurn({
  draft,
  change,
  onReturn,
}: {
  draft: MatronDraft;
  change: (next: MatronDraft) => void;
  onReturn: () => void;
}) {
  const { state, dispatch } = useGame();
  const setLocked = useNavigation((s) => s.setLocked);
  useEffect(() => {
    setLocked(true);
    return () => setLocked(false);
  }, [setLocked]);
  const { actor, first, pairs, review } = draft;
  const { ref, controls } = useSwapMotion(!review);
  const limit = matronLimit(state, actor);
  const full = pairs.length >= limit;
  const plan = matronPlan(state, actor, pairs);
  const swap = (a: string, b: string) => {
    if (full || a === b || !canMoveSeat(state, a) || !canMoveSeat(state, b)) return;
    change({ ...draft, first: null, pairs: [...pairs, [a, b]] });
  };
  const tap = (id: string) => {
    if (first && first !== id) swap(first, id);
    else change({ ...draft, first: first ? null : id });
  };
  const undo = () => change({ ...draft, first: null, pairs: first ? pairs : pairs.slice(0, -1) });
  const confirm = () => {
    if (plan) dispatch(plan.event);
    onReturn();
  };
  const count = `${pairs.length} swap${pairs.length === 1 ? '' : 's'}`;
  const player = state.players[actor];
  if (!player || !limit || (pairs.length && !plan))
    return <PlayerMode message="Hand back to the Storyteller" onStorytellerUnlock={onReturn} />;
  return (
    <PhoneHolders.Provider value={[player]}>
      <PlayerMode
        title={
          review
            ? 'Hand the phone back to the Storyteller'
            : hiddenIdentities(state)
              ? undefined
              : 'Matron'
        }
        message={
          review
            ? plan
              ? `Review ${count}`
              : 'No swaps'
            : full
              ? 'All pairs chosen'
              : `Choose up to ${limit} swaps`
        }
        footer={
          review ? (
            <button onClick={() => change({ ...draft, review: false })}>Edit choices</button>
          ) : (
            <>
              <button
                className="primary"
                disabled={!!first}
                onClick={() => change({ ...draft, review: true })}
              >
                {pairs.length ? `Finish · ${count}` : 'No swaps'}
              </button>
              {(first || pairs.length > 0) && (
                <button onClick={undo}>{first ? 'Clear pick' : 'Undo last'}</button>
              )}
            </>
          )
        }
        {...(review && {
          onStorytellerUnlock: confirm,
          holdLabel: plan ? 'Storyteller: hold to confirm swaps' : 'Storyteller: hold to return',
        })}
      >
        <div ref={ref} className={review ? 'matron-turn reviewing' : 'matron-turn'}>
          <div aria-live="polite" className="matron-hint">
            {review ? (
              plan ? (
                'Wait for the Storyteller before moving.'
              ) : (
                'No seats will change.'
              )
            ) : full ? (
              'Check the new seating below.'
            ) : first ? (
              <NoteParts
                state={state}
                roleIcons={false}
                parts={note`Who swaps with ${who(first)}?`}
              />
            ) : (
              'Drag one person onto another or tap two people.'
            )}
          </div>
          <TownSquare
            state={plan?.preview ?? state}
            {...(!review && !full && { onPlayerTap: tap, onSwap: swap })}
            seat={(p) => ({ highlight: first === p.id, disabled: !canMoveSeat(state, p.id) })}
          />
          {controls}
          {pairs.length > 0 && (
            <ol className="matron-pairs">
              {pairs.map(([a, b], i) => (
                <li key={i}>
                  <NoteParts state={state} roleIcons={false} parts={note`${who(a)} ↔ ${who(b)}`} />
                </li>
              ))}
            </ol>
          )}
          {!review && (
            <div className="muted">
              {full
                ? 'You can undo the last pair.'
                : 'Choose all pairs now. Unused swaps don’t carry over.'}{' '}
              Leave anyone who can’t move in place.
            </div>
          )}
        </div>
      </PlayerMode>
    </PhoneHolders.Provider>
  );
}
