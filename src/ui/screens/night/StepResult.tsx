import { getCharacter } from '../../../data/characters';
import { allAnswered } from '../../../engine/resolution/decisions';
import { DecisionList } from '../../components/DecisionList';
import { AnswerPicker } from './AnswerPicker';
import { CharacterAnswerPicker } from './CharacterAnswerPicker';
import { choiceOutcome, completeChoiceStep, completeShownStep, type StepEnv } from './stepEnv';

/** Back with the Storyteller after the player's turn: the outcome, and moving on. */
export function StepResultView({ env }: { env: StepEnv }) {
  const { step, behaviour, runner, state, ctx } = env;
  const showAgain = () => env.set({ stage: 'player' });
  const backToBrief = (
    <button onClick={() => env.set({ stage: 'brief', view: 'prompt' })}>Back to the brief</button>
  );

  // Info steps: it was shown; record what was shown and move on.
  if (step.kind !== 'character' || behaviour?.kind !== 'choose') {
    let shownText = '';
    const shown = () => completeShownStep(env);
    if (behaviour?.kind === 'number' && typeof runner.answer === 'number') {
      shownText = `: ${runner.answer}`;
    } else if (behaviour?.kind === 'character' && typeof runner.answer === 'string') {
      shownText = `: ${getCharacter(runner.answer).name}`;
    }
    return (
      <>
        <p className="notice ok">Shown{shownText}.</p>
        <button className="primary" onClick={shown}>
          Next step
        </button>
        <button onClick={showAgain}>Show again</button>
        {backToBrief}
      </>
    );
  }

  // Choice steps: what they chose, any questions for the Storyteller, and what it means.
  if (!ctx) return null;
  const answers = runner.decisions;
  const decisions = behaviour.decisions?.(ctx, runner.choices, answers) ?? [];
  const answered = allAnswered(decisions, answers);
  const preview = behaviour.resolve(ctx, runner.choices, answers);
  const { yesNo, character } = preview;
  const yesNoAnswer = typeof runner.answer === 'boolean' ? runner.answer : (yesNo?.truth ?? null);
  const characterAnswer =
    typeof runner.answer === 'string' ? runner.answer : (character?.truth ?? null);
  const outcome = choiceOutcome(env);
  // For a drunk or poisoned player: what a sober one would have been told. Reference only.
  const reference = ctx.sober
    ? undefined
    : behaviour.resolve({ ...ctx, sober: true }, runner.choices, answers);
  const side = outcome?.win?.winner === 'good' ? 'good' : 'evil';

  return (
    <>
      <DecisionList
        state={state}
        decisions={decisions}
        answers={answers}
        onAnswer={(id, value) => env.set({ decisions: { ...answers, [id]: value } })}
      />
      {preview.summary && (answered || decisions.length === 0) && (
        <p className="notice info">{preview.summary}</p>
      )}
      {yesNo && (
        <>
          <AnswerPicker
            answer={yesNo}
            reference={reference?.yesNo?.truth ?? null}
            values={[true, false]}
            value={yesNoAnswer}
            onChange={(v) => env.set({ answer: v })}
            format={(v) => (v ? 'Yes' : 'No')}
          />
          <button
            onClick={() =>
              yesNoAnswer !== null &&
              env.set({ stage: 'player', view: 'answer', answer: yesNoAnswer })
            }
            disabled={yesNoAnswer === null}
          >
            Show the answer on the phone
          </button>
        </>
      )}
      {character && (
        <>
          <CharacterAnswerPicker
            state={state}
            answer={character}
            reference={reference?.character?.truth ?? null}
            value={characterAnswer}
            onChange={(v) => env.set({ answer: v })}
          />
          <button
            onClick={() =>
              characterAnswer !== null &&
              env.set({ stage: 'player', view: 'answer', answer: characterAnswer })
            }
            disabled={characterAnswer === null}
          >
            Show the character on the phone
          </button>
        </>
      )}
      {outcome?.win && (
        <p className="notice warning">
          This ends the game: {side} wins. {outcome.win.reason}
        </p>
      )}
      <button
        className="primary"
        onClick={() => completeChoiceStep(env)}
        disabled={!outcome}
        style={{ opacity: outcome ? 1 : 0.5 }}
      >
        {outcome?.win
          ? `Confirm: ${side} wins`
          : yesNo || character
            ? 'Answer given: next step'
            : 'Confirm: next step'}
      </button>
      <button
        onClick={() => env.set({ stage: 'player', view: 'prompt', choices: [], decisions: {} })}
      >
        Let them choose again
      </button>
      {backToBrief}
    </>
  );
}
