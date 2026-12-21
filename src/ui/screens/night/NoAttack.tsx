import { noAttack, toymakerStatus } from '../../../engine/characters/storyteller/toymaker';
import { hasStorytellerCharacter } from '../../../engine/selectors/storyteller';
import { DecisionList } from '../../components/DecisionList';
import { RichText } from '../../components/RichText';
import { BriefGrimoire } from './BriefGrimoire';
import type { StepEnv } from './stepEnv';

/** The Storyteller records the pass, or keeps the Demon asleep. Earlier effects can still matter. */
export function NoAttack({ env }: { env: StepEnv }) {
  const { step, ctx, behaviour, runner, state } = env;
  if (!ctx) return null;
  const { decisions, ready, summary, effects, result, win } = noAttack(
    step,
    ctx,
    behaviour,
    runner.decisions,
  );
  return (
    <>
      {step.toymaker?.forced ? (
        <div className="notice warning">
          <strong>Toymaker · Don’t wake {ctx.actor.name}.</strong> An attack could end the game and
          the Demon hasn’t passed yet. Leave them asleep. This covers the required night off.
        </div>
      ) : step.asleep ? (
        <div className="notice warning">
          The Exorcist chose {ctx.actor.name}. Leave them asleep.
          {hasStorytellerCharacter(state, 'toymaker') && <p>Toymaker · {toymakerStatus(state)}</p>}
        </div>
      ) : (
        <div className="notice info">
          <strong>{ctx.actor.name} chose no attack.</strong>{' '}
          {step.toymaker?.pretend
            ? 'The Lunatic’s choice leaves the real Demon’s record unchanged.'
            : 'This counts for the Toymaker, even if the Demon changes.'}
        </div>
      )}
      {step.asleep && <BriefGrimoire state={state} step={step} night={env.night} />}
      {decisions.length > 0 && (
        <DecisionList
          state={state}
          decisions={decisions}
          answers={runner.decisions}
          onAnswer={(id, value) => env.set({ decisions: { ...runner.decisions, [id]: value } })}
        />
      )}
      {summary && (
        <p className="notice info">
          <RichText text={summary} />
        </p>
      )}
      {win && (
        <p className="notice warning">
          {win.winner === 'good' ? 'Good' : 'Evil'} wins. <RichText text={win.reason} />
        </p>
      )}
      <button
        className="primary"
        disabled={!ready}
        onClick={() => env.complete(result, effects, win ? [{ type: 'GameEnded', ...win }] : [])}
      >
        {win
          ? `Confirm: ${win.winner} wins`
          : step.toymaker
            ? 'Confirm no attack'
            : 'Done: next step'}
      </button>
    </>
  );
}
