import type { StepEnv } from '../night/stepEnv';

/** Private draft. Only the answer is shown when the phone changes hands. */
export function FibbinReminder({
  selected,
  onChange,
  hint = 'Choose an incorrect answer.',
}: {
  selected: boolean;
  onChange: (selected: boolean) => void;
  hint?: string;
}) {
  return (
    <aside className="notice warning fibbin-reminder">
      <div aria-live="polite">
        <strong>{selected ? 'Fibbin selected' : 'Fibbin'}</strong> ·{' '}
        {selected ? hint : 'Once per game, you may give one good player incorrect information.'}
      </div>
      <button className="chip" onClick={() => onChange(!selected)}>
        {selected ? 'Cancel Fibbin' : 'Use Fibbin'}
      </button>
    </aside>
  );
}

export function NightFibbin({ env }: { env: StepEnv }) {
  if (!env.offerFibbin) return null;
  const showRole = env.behaviour?.kind === 'players' && env.behaviour.showCharacters;
  return (
    <FibbinReminder
      selected={!!env.ctx?.fibbin}
      hint={
        showRole
          ? 'Choose the real grandchild, then show a different character.'
          : 'Choose an incorrect answer. This uses the Fibbin when you give the answer.'
      }
      onChange={(fibbin) => env.set({ fibbin, answer: null, picked: null })}
    />
  );
}
