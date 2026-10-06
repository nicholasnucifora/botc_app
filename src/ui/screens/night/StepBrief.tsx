import { evilInfoCard, officialReminder } from '../../../engine/night/brief';
import type { Notice } from '../../../engine/night/behaviour';
import { StartingInfoEditor } from '../setup/StartingInfoEditor';
import { useSetup } from '../setup/useSetup';
import { useGame } from '../../useGame';
import { AnswerPicker } from './AnswerPicker';
import type { StepEnv } from './stepEnv';
import { EvilInfoView } from './PlayerCards';
import { hasBlockingIssues } from '../../../engine/setup/validate';
import { BriefGrimoire } from './BriefGrimoire';
import { oneOfTwoComplete } from '../../../engine/characters/tb/oneOfTwo';
import { CharacterAnswerPicker } from './CharacterAnswerPicker';
import { WinCard } from '../game/WinCard';

/**
 * The Storyteller's view before waking anyone: reminders about the current situation first,
 * then whatever needs deciding, then the action that hands the phone over.
 */
export function StepBrief({ env, notices }: { env: StepEnv; notices: Notice[] }) {
  const { dispatch } = useGame();
  const { issues } = useSetup();
  const { step, behaviour, ctx, night } = env;
  const actorName = ctx?.actor.name;

  let body = null;
  let primary: { label: string; onClick: () => void; enabled?: boolean } | null = null;

  switch (step.kind) {
    case 'dusk':
      primary = { label: 'Eyes are closed: begin', onClick: () => env.complete({ kind: 'done' }) };
      break;
    case 'dawn':
      body = <WinCard />;
      primary = {
        label: `End night ${night}`,
        onClick: () => dispatch({ type: 'DawnReached', night }),
      };
      break;
    case 'storyteller':
      body = <OfficialReminder text={officialReminder(step, night)} />;
      primary = { label: 'Done', onClick: () => env.complete({ kind: 'done' }) };
      break;
    case 'youare':
      primary = {
        label: `Show ${env.state.players[step.actorIds[0]!]?.name} who they are now`,
        onClick: () => env.set({ stage: 'player' }),
      };
      break;
    case 'minioninfo':
    case 'demoninfo':
    case 'travellerinfo':
      body = (
        <div className="card" style={{ textAlign: 'center' }}>
          <div className="section-title">They will see</div>
          <EvilInfoView card={evilInfoCard(env.state, step)} />
        </div>
      );
      primary = { label: 'Show to them', onClick: () => env.set({ stage: 'player' }) };
      break;
    case 'character':
      if (!behaviour) {
        body = <OfficialReminder text={officialReminder(step, night)} />;
        primary = { label: 'Done', onClick: () => env.complete({ kind: 'done' }) };
      } else if (behaviour.kind === 'choose') {
        body = <OfficialReminder text={officialReminder(step, night)} />;
        primary = {
          label: `Hand the phone to ${actorName}`,
          onClick: () => env.set({ stage: 'player', view: 'prompt', choices: [], decisions: {} }),
        };
      } else if (behaviour.kind === 'number') {
        const answer = behaviour.answer(ctx!);
        const value = (env.runner.answer as number | null) ?? answer.truth;
        const max = behaviour.max(ctx!);
        body = (
          <AnswerPicker
            answer={answer}
            reference={ctx!.sober ? null : behaviour.answer({ ...ctx!, sober: true }).truth}
            values={Array.from({ length: max + 1 }, (_, i) => i)}
            value={value}
            onChange={(v) => env.set({ answer: v })}
            format={String}
          />
        );
        primary = {
          label: `Show ${actorName} the number`,
          enabled: value !== null,
          onClick: () => env.set({ stage: 'player', answer: value }),
        };
      } else if (behaviour.kind === 'oneOfTwo') {
        body = <OneOfTwoBrief env={env} />;
        primary = {
          label: `Show ${actorName} their info`,
          onClick: () => env.set({ stage: 'player' }),
          enabled:
            oneOfTwoComplete(env.state.startingInfo[behaviour.rules.holderId], behaviour.rules) &&
            !hasBlockingIssues(issues.filter((i) => i.topic === behaviour.rules.holderId)),
        };
      } else if (behaviour.kind === 'character') {
        const answer = behaviour.answer(ctx!);
        const value = (env.runner.answer as string | null) ?? answer.truth;
        body = (
          <CharacterAnswerPicker
            state={env.state}
            answer={answer}
            reference={ctx!.sober ? null : behaviour.answer({ ...ctx!, sober: true }).truth}
            value={value}
            onChange={(v) => env.set({ answer: v })}
          />
        );
        primary = {
          label: `Show ${actorName} the character`,
          enabled: value !== null,
          onClick: () => env.set({ stage: 'player', answer: value }),
        };
      } else if (behaviour.kind === 'grimoire') {
        primary = {
          label: `Show the grimoire to ${actorName}`,
          onClick: () => env.set({ stage: 'player' }),
        };
      }
      break;
  }

  return (
    <>
      <ul className="issue-list">
        {notices.map((n, i) => (
          <li key={i} className={`notice ${n.tone}`}>
            {n.text}
          </li>
        ))}
      </ul>
      {/* The 1-of-2 info editor has its own grimoire to pick on. */}
      {step.kind !== 'dusk' && behaviour?.kind !== 'oneOfTwo' && (
        <BriefGrimoire state={env.state} step={step} night={night} />
      )}
      {body}
      <div className="sticky-actions">
        {primary && (
          <button
            className="primary"
            onClick={primary.onClick}
            disabled={primary.enabled === false}
            style={{ opacity: primary.enabled === false ? 0.5 : 1 }}
          >
            {primary.label}
          </button>
        )}
        {step.kind === 'character' && behaviour && (
          <button onClick={() => env.complete({ kind: 'done' })} style={{ fontSize: '0.9rem' }}>
            Skip this step
          </button>
        )}
      </div>
    </>
  );
}

function OfficialReminder({ text }: { text: string | undefined }) {
  if (!text) return null;
  return <p className="reminder-text">{text.replace(/:reminder:/g, '').replace(/\*/g, '')}</p>;
}

/** Washerwoman / Librarian / Investigator: the info prepared at setup, editable here. */
function OneOfTwoBrief({ env }: { env: StepEnv }) {
  const { issues } = useSetup();
  const behaviour = env.behaviour;
  if (behaviour?.kind !== 'oneOfTwo') return null;
  const topicIssues = issues.filter((i) => i.topic === behaviour.rules.holderId);
  return (
    <>
      <StartingInfoEditor rules={behaviour.rules} />
      {hasBlockingIssues(topicIssues) && (
        <p className="notice warning">Fix the info above before showing it.</p>
      )}
    </>
  );
}
