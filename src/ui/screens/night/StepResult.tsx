import { newId } from '../../../app/ids';
import { nightContext } from '../../../engine/night/brief';
import { AnswerPicker } from './AnswerPicker';
import type { StepEnv } from './stepEnv';

/** Back with the Storyteller after the player's turn: the outcome, and moving on. */
export function StepResultView({ env }: { env: StepEnv }) {
  const { step, behaviour, runner, state, ctx } = env;
  const showAgain = () => env.set({ stage: 'player' });
  const backToBrief = (
    <button onClick={() => env.set({ stage: 'brief', view: 'prompt' })}>Back to the brief</button>
  );

  // Info steps: it was shown; record what was shown and move on.
  if (step.kind !== 'character' || behaviour?.kind !== 'choose') {
    const shown = () => {
      if (behaviour?.kind === 'number' && typeof runner.answer === 'number') {
        env.complete({ kind: 'number', value: runner.answer });
      } else if (behaviour?.kind === 'oneOfTwo') {
        const info = state.startingInfo[behaviour.rules.holderId];
        env.complete(
          info
            ? {
                kind: 'oneOfTwo',
                shownCharacterId: info.shownCharacterId,
                playerIds: info.playerIds,
              }
            : { kind: 'done' },
        );
      } else {
        env.complete({ kind: 'done' });
      }
    };
    return (
      <>
        <p className="notice ok">
          Shown
          {behaviour?.kind === 'number' && typeof runner.answer === 'number'
            ? `: ${runner.answer}`
            : ''}
          .
        </p>
        <button className="primary" onClick={shown}>
          Next step
        </button>
        <button onClick={showAgain}>Show again</button>
        {backToBrief}
      </>
    );
  }

  // Choice steps: what they chose and what it means.
  if (!ctx) return null;
  const preview = behaviour.resolve(ctx, runner.choices);
  const yesNo = preview.yesNo;
  const answer = typeof runner.answer === 'boolean' ? runner.answer : (yesNo?.truth ?? null);

  const confirm = () => {
    // Re-resolve with a fresh context so the recorded reminders get their final ids.
    const outcome = behaviour.resolve(
      nightContext(state, env.night, ctx.actor, newId),
      runner.choices,
    );
    if (yesNo) {
      if (answer === null) return;
      env.complete({ kind: 'yesno', playerIds: runner.choices, value: answer }, outcome.events);
    } else {
      env.complete({ kind: 'choice', playerIds: runner.choices }, outcome.events);
    }
  };

  return (
    <>
      <p className="notice info">{preview.summary}</p>
      {yesNo && (
        <>
          <AnswerPicker
            answer={yesNo}
            values={[true, false]}
            value={answer}
            onChange={(v) => env.set({ answer: v })}
            format={(v) => (v ? 'Yes' : 'No')}
          />
          <button
            onClick={() => answer !== null && env.set({ stage: 'player', view: 'answer', answer })}
            disabled={answer === null}
          >
            Show the answer on the phone
          </button>
        </>
      )}
      <button
        className="primary"
        onClick={confirm}
        disabled={yesNo !== undefined && answer === null}
        style={{ opacity: yesNo !== undefined && answer === null ? 0.5 : 1 }}
      >
        {yesNo ? 'Answer given: next step' : 'Confirm: next step'}
      </button>
      <button onClick={() => env.set({ stage: 'player', view: 'prompt', choices: [] })}>
        Let them choose again
      </button>
      {backToBrief}
    </>
  );
}
