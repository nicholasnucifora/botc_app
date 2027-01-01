import { Icon } from '../../components/LineIcon';
import { useRedesign } from '../../redesign';
import { KnavesSetup } from '../game/Knaves';
import { useEffect } from 'react';
import { useNavigation, type SetupStep } from '../../../app/navigation';
import { bagForGame, usePreparedBags } from '../../../app/preparedBags';
import { storytellerEvents, useGameStoryteller } from '../../../app/storyteller';
import type { SetupIssue, SetupSection } from '../../../engine/setup/issues';
import { hiddenIdentities } from '../../../engine/selectors/storyteller';
import { assignedByGardener } from '../../../engine/setup/handout';
import { hasBlockingIssues } from '../../../engine/setup/validate';
import { isTraveller, seatedPlayers } from '../../../engine/selectors/players';
import { IssueList } from '../../components/IssueList';
import { StartNightOne } from './StartNightOne';
import { useSetup } from './useSetup';

const SECTIONS: ReadonlyArray<[SetupSection, SetupStep, string]> = [
  ['bag', 'bag', 'Characters'],
  ['grimoire', 'grimoire', 'Grimoire'],
  ['prep', 'prep', 'Night 1 prep'],
];

export function ReviewStep({ onGoTo }: { onGoTo: (step: SetupStep) => void }) {
  const modern = useRedesign();
  const { state, issues, dispatch } = useSetup();
  const replace = useNavigation((s) => s.replace);
  const prepared = usePreparedBags((s) => s.bags);
  const loadPrepared = usePreparedBags((s) => s.load);
  const startedWith = usePreparedBags((s) => s.startedWith);
  const storyteller = useGameStoryteller(state);
  useEffect(() => {
    if (prepared === null) void loadPrepared();
  }, [prepared, loadPrepared]);
  const fromBag = bagForGame(prepared, state) !== undefined;
  const whoseBag = state.preparedBagBy ? `${state.preparedBagBy.name}'s bag` : 'the prepared bag';
  const startNight = () => {
    dispatch(...storytellerEvents(state, storyteller), { type: 'NightStarted', night: 1 });
    // Only now is the prepared bag used up.
    startedWith(state);
    replace({ name: 'game', gameId: state.id });
    window.scrollTo(0, 0);
  };
  const players = seatedPlayers(state);
  const travellers = players.filter(isTraveller).length;
  const blocked = hasBlockingIssues(issues);

  return (
    <>
      <p className={modern ? 'setup-rule' : 'card'} style={{ margin: 0 }}>
        {modern && <Icon name="people" />}
        {players.length - travellers} players
        {travellers > 0 && ` + ${travellers} Traveller${travellers > 1 ? 's' : ''}`}
      </p>

      <KnavesSetup />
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

      {!hiddenIdentities(state) && assignedByGardener(state) && !state.handedOut ? (
        <section className="card angel-stack">
          <strong>Gardener</strong>
          <div>
            Assign the characters in the grimoire and show everyone their own role before night 1.
          </div>
          <button onClick={() => onGoTo('grimoire')}>Go to Grimoire</button>
        </section>
      ) : blocked ? (
        <p className="issue error">Fix the red items above before starting.</p>
      ) : (
        <>
          <div className={modern ? 'setup-ready' : 'card'} style={{ borderColor: 'var(--good)' }}>
            <strong>{modern && <Icon name="check" size={22} />}Setup looks good.</strong>
            <p className="muted" style={{ marginBottom: 0 }}>
              Starting the night locks in the setup. You can still undo it.
              {fromBag && ` It also takes ${whoseBag} off the saved bags.`}
            </p>
          </div>
          <StartNightOne onStart={startNight} />
        </>
      )}
    </>
  );
}
