import { newId } from '../../../app/ids';
import { getCharacter } from '../../../data/characters';
import { nightContext } from '../../../engine/night/brief';
import { allAnswered } from '../../../engine/resolution/decisions';
import { DecisionList } from '../../components/DecisionList';
import { AnswerPicker } from './AnswerPicker';
import { CharacterAnswerPicker } from './CharacterAnswerPicker';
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
    let shownText = '';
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
      } else if (behaviour?.kind === 'character' && ctx && typeof runner.answer === 'string') {
        const subject = behaviour.subject(ctx);
        env.complete({
          kind: 'character',
          playerIds: subject ? [subject] : [],
          characterId: runner.answer,
        });
      } else {
        env.complete({ kind: 'done' });
      }
    };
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
  const ready =
    answered &&
    (yesNo === undefined || yesNoAnswer !== null) &&
    (character === undefined || characterAnswer !== null);

  const confirm = () => {
    if (!ready) return;
    // Re-resolve with a fresh context so the recorded reminders get their final ids.
    const outcome = behaviour.resolve(
      nightContext(state, env.night, ctx.actor, newId),
      runner.choices,
      answers,
    );
    if (yesNo) {
      env.complete(
        { kind: 'yesno', playerIds: runner.choices, value: yesNoAnswer! },
        outcome.events,
      );
    } else if (character) {
      env.complete(
        { kind: 'character', playerIds: runner.choices, characterId: characterAnswer! },
        outcome.events,
      );
    } else {
      env.complete({ kind: 'choice', playerIds: runner.choices }, outcome.events);
    }
  };

  return (
    <>
      <DecisionList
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
      <button
        className="primary"
        onClick={confirm}
        disabled={!ready}
        style={{ opacity: ready ? 1 : 0.5 }}
      >
        {yesNo || character ? 'Answer given: next step' : 'Confirm: next step'}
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
