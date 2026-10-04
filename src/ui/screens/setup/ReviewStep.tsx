import type { SetupStep } from '../../../app/navigation';
import type { SetupIssue, SetupSection } from '../../../engine/setup/issues';
import { hasBlockingIssues } from '../../../engine/setup/validate';
import { isTraveller, seatedPlayers } from '../../../engine/selectors/players';
import { IssueList } from '../../components/IssueList';
import { useSetup } from './useSetup';

const SECTIONS: ReadonlyArray<[SetupSection, SetupStep, string]> = [
  ['players', 'players', 'Players'],
  ['characters', 'characters', 'Characters'],
  ['prep', 'prep', 'Night 1 prep'],
];

export function ReviewStep({ onGoTo }: { onGoTo: (step: SetupStep) => void }) {
  const { state, issues } = useSetup();
  const players = seatedPlayers(state);
  const travellers = players.filter(isTraveller).length;
  const blocked = hasBlockingIssues(issues);

  return (
    <>
      <p className="card" style={{ margin: 0 }}>
        {players.length - travellers} players
        {travellers > 0 && ` + ${travellers} Traveller${travellers > 1 ? 's' : ''}`}
      </p>

      {SECTIONS.map(([section, step, label]) => {
        const sectionIssues: SetupIssue[] = issues.filter((i) => i.section === section);
        if (sectionIssues.length === 0) return null;
        return (
          <section key={section} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="row">
              <h2 className="section-title grow" style={{ margin: 0 }}>
                {label}
              </h2>
              <button onClick={() => onGoTo(step)}>Go to {label}</button>
            </div>
            <IssueList issues={sectionIssues} />
          </section>
        );
      })}

      {blocked ? (
        <p className="issue error">Fix the red items above before starting.</p>
      ) : (
        <div className="card" style={{ borderColor: 'var(--good)' }}>
          <strong>Setup looks good.</strong>
          <p className="muted" style={{ marginBottom: 0 }}>
            Running night 1 is the next thing being built. Your setup is saved on this device.
          </p>
        </div>
      )}
    </>
  );
}
