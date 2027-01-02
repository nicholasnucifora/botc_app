import { NightKnaves } from '../game/Knaves';
import { NightRevolutionary } from '../game/Revolutionary';
import { getCharacter } from '../../../data/characters';
import { toymakerPass } from '../../../engine/characters/storyteller/toymaker';
import { changedTonight, changedTonightNote, nightPicker } from '../../../engine/night/choice';
import { allAnswered, answerInOrder } from '../../../engine/resolution/decisions';
import { DecisionList } from '../../components/DecisionList';
import { AnswerPicker } from './AnswerPicker';
import { CharacterAnswerPicker } from './CharacterAnswerPicker';
import { PairPicker } from './PairPicker';
import { FiascoReminder } from './FiascoReminder';
import { NightFibbin } from '../game/FibbinReminder';
import {
  choiceOutcome,
  completeChoiceStep,
  completeShownStep,
  choiceQuestions,
  previewChoice,
  type StepEnv,
} from './stepEnv';
import { RichText } from '../../components/RichText';
import { NoAttack } from './NoAttack';
import { AttackOrder } from './AttackOrder';

/** Back with the Storyteller after the player's turn: the outcome, and moving on. */
export function StepResultView({ env }: { env: StepEnv }) {
  const { step, behaviour, runner, state, ctx } = env;
  const showAgain = () => env.set({ stage: 'player' });
  const backToBrief = (
    <button
      onClick={() =>
        env.set({
          stage: 'brief',
          view: 'prompt',
          fibbin: false,
          speaker: null,
          revolutionary: null,
          answer: env.knaves || ctx?.fibbin || ctx?.revolutionary ? null : runner.answer,
        })
      }
    >
      Back to the brief
    </button>
  );
  const chooseAgain = (
    <button
      onClick={() =>
        env.set({
          stage: 'player',
          view: 'prompt',
          choices: [],
          decisions: {},
          picked: null,
          declined: false,
          fibbin: false,
          speaker: null,
          revolutionary: null,
          answer: null,
        })
      }
    >
      Let them choose again
    </button>
  );

  if (step.kind === 'travellerinfo') {
    return (
      <div className="sticky-actions">
        <button className="primary" onClick={() => completeShownStep(env)}>
          Yes, continue
        </button>
        <button onClick={showAgain}>Show again</button>
      </div>
    );
  }

  // Info steps: it was shown; record what was shown and move on.
  if (step.kind !== 'character' || behaviour?.kind !== 'choose') {
    let shownText = '';
    const shown = () => completeShownStep(env);
    if (behaviour?.kind === 'number' && typeof runner.answer === 'number') {
      shownText = `: ${runner.answer}`;
    } else if (behaviour?.kind === 'character' && typeof runner.answer === 'string') {
      shownText = `: ${getCharacter(runner.answer).name}`;
    } else if (behaviour?.kind === 'yesno' && typeof runner.answer === 'boolean') {
      shownText = `: ${runner.answer ? 'Yes' : 'No'}`;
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

  if (!ctx) return null;
  if (runner.declined) {
    return (
      <>
        {step.toymaker ? (
          <NoAttack env={env} />
        ) : (
          <>
            <p className="notice info">{ctx.actor.name} chose not to use their ability tonight.</p>
            <button className="primary" onClick={() => completeChoiceStep(env)}>
              Confirm: next step
            </button>
          </>
        )}
        {chooseAgain}
        {backToBrief}
      </>
    );
  }

  // They chose someone who died (or came back to life) earlier tonight, without knowing: the
  // rules don't allow it, so they choose again, and now they know.
  const changed = changedTonight(ctx, behaviour, runner.choices);
  if (changed.length > 0 && behaviour.checkPrivately) {
    return (
      <>
        <p className="notice warning">{behaviour.checkPrivately}</p>
        {chooseAgain}
        {backToBrief}
      </>
    );
  }
  if (changed.length > 0) {
    const toldAbout = [...runner.toldAbout, ...changed];
    const needsReturn = nightPicker(ctx, behaviour, toldAbout).returns.length > 0;
    return (
      <>
        <p className="notice warning">
          <RichText text={changedTonightNote(ctx, changed)} state={state} />
        </p>
        <button
          className="primary"
          onClick={() =>
            env.set({
              stage: needsReturn ? 'brief' : 'player',
              view: 'prompt',
              choices: [],
              decisions: {},
              picked: null,
              declined: false,
              answer: null,
              revolutionary: null,
              speaker: null,
              toldAbout,
            })
          }
        >
          {needsReturn ? 'Check available players' : 'Let them choose again'}
        </button>
        {backToBrief}
      </>
    );
  }

  // Choice steps: what they chose, any questions for the Storyteller, and what it means.
  const answers = runner.decisions;
  const decisions = choiceQuestions(env);
  const retry = decisions.find((d) => d.reselect === 'usual');
  if (retry)
    return (
      <>
        <p className="notice warning">{retry.question}</p>
        {chooseAgain}
        {retry.options.map((option) => (
          <button
            key={option.value}
            onClick={() => env.set({ decisions: { ...answers, [retry.id]: option.value } })}
          >
            {option.label}
          </button>
        ))}
        {backToBrief}
      </>
    );
  const answered = allAnswered(decisions, answers);
  const preview = previewChoice(env)!;
  const { yesNo, character, pair, number } = preview;
  const waiting = env.knaves?.waiting && !!(yesNo || character || pair || number);
  const numberAnswer = typeof runner.answer === 'number' ? runner.answer : (number?.truth ?? null);
  const yesNoAnswer = typeof runner.answer === 'boolean' ? runner.answer : (yesNo?.truth ?? null);
  const characterAnswer =
    typeof runner.answer === 'string' ? runner.answer : (character?.truth ?? null);
  const pairAnswer = Array.isArray(runner.answer) ? runner.answer : [];
  const outcome = choiceOutcome(env);
  const side = outcome?.win?.winner === 'good' ? 'good' : 'evil';
  const toPhone = (answer: boolean | string | string[] | null, label: string) => (
    <button
      onClick={() => answer !== null && env.set({ stage: 'player', view: 'answer', answer })}
      disabled={answer === null || (Array.isArray(answer) && answer.length < 2)}
    >
      {label}
    </button>
  );

  return (
    <>
      {behaviour.attackOrder && runner.choices.length > 1 && (
        <AttackOrder state={state} choices={runner.choices} />
      )}
      <DecisionList
        state={state}
        decisions={decisions}
        answers={answers}
        onAnswer={(id, value) =>
          env.set({
            decisions: behaviour.attackOrder
              ? answerInOrder(decisions, answers, id, value)
              : { ...answers, [id]: value },
          })
        }
        onAsk={(d) => env.set({ stage: 'asked', asking: d.id })}
      />
      {preview.summary && (answered || decisions.length === 0) && (
        <p className="notice info">
          <RichText text={preview.summary} state={state} />
        </p>
      )}
      {step.toymaker && !step.toymaker.pretend && !toymakerPass(state) && (
        <p className="notice info">
          Toymaker · Choosing a target counts as an attack even if nobody dies. The Demon still owes
          a pass.
        </p>
      )}
      {(yesNo || character || pair || number) && <NightKnaves env={env} />}
      {!waiting && answered && (yesNo || character || pair || number) && (
        <>
          <NightRevolutionary env={env} />
          <NightFibbin env={env} />
          {!ctx.fibbin && !ctx.knavesLie && <FiascoReminder env={env} />}
        </>
      )}
      {!waiting && yesNo && (
        <>
          <AnswerPicker
            registered={!!ctx.revolutionary}
            answer={yesNo}
            values={[true, false]}
            value={yesNoAnswer}
            onChange={(v) => env.set({ answer: v })}
            format={(v) => (v ? 'Yes' : 'No')}
          />
          {toPhone(yesNoAnswer, 'Show the answer on the phone')}
        </>
      )}
      {!waiting && character && (
        <>
          {(!ctx.revolutionary || !character.truth) && (
            <CharacterAnswerPicker
              state={state}
              answer={character}
              value={characterAnswer}
              onChange={(v) => env.set({ answer: v })}
            />
          )}
          {toPhone(characterAnswer, 'Show the character on the phone')}
        </>
      )}
      {!waiting && number && (
        <>
          <AnswerPicker
            registered={!!ctx.revolutionary}
            answer={number}
            values={Array.from({ length: number.max + 1 }, (_, i) => i)}
            value={numberAnswer}
            onChange={(v) => env.set({ answer: v })}
            format={String}
          />
          <button
            onClick={() =>
              numberAnswer !== null &&
              env.set({ stage: 'player', view: 'answer', answer: numberAnswer })
            }
            disabled={numberAnswer === null}
          >
            Show the number on the phone
          </button>
        </>
      )}
      {!waiting && pair && (
        <>
          <PairPicker
            state={state}
            answer={pair}
            value={pairAnswer}
            onChange={(v) => env.set({ answer: v })}
          />
          {toPhone(pairAnswer, 'Show the tokens on the phone')}
        </>
      )}
      {outcome?.win && (
        <p className="notice warning">
          This ends the game: {side} wins. <RichText text={outcome.win.reason} state={state} />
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
          : yesNo || character || pair || number
            ? 'Answer given: next step'
            : 'Confirm: next step'}
      </button>
      {!decisions.some((d) => d.reselect === 'revealsRole') && chooseAgain}
      {backToBrief}
    </>
  );
}
