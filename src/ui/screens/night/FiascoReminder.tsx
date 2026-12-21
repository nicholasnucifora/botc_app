import { fiascoAtNight } from '../../../engine/characters/storyteller/deusExFiasco';
import { useGame } from '../../useGame';
import type { StepEnv } from './stepEnv';

/** Storyteller only. Keep any chosen answer and the runner's place when the cue is dismissed. */
export function FiascoReminder({ env }: { env: StepEnv }) {
  const { state, dispatch } = useGame();
  const cue = fiascoAtNight(state, env.step.kind === 'dawn' ? 'dawn' : env.behaviour, env.ctx);
  if (!cue) return null;
  return (
    <aside className="notice info fiasco-reminder">
      <div>
        <strong>Deus ex Fiasco</strong> · {cue.text}
      </div>
      <div className="row">
        {cue.canDefer && (
          <button
            className="link-button"
            onClick={() => dispatch({ type: 'FiascoReminderSet', mode: 'announce' })}
          >
            Remind at dawn
          </button>
        )}
        <button
          className="link-button"
          onClick={() => dispatch({ type: 'FiascoReminderSet', mode: 'hidden' })}
        >
          {state.fiascoReminder === 'announce' ? 'Announced · Hide reminder' : 'Hide for this game'}
        </button>
      </div>
    </aside>
  );
}
