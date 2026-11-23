import { useNavigation } from '../../app/navigation';
import { getCharacter } from '../../data/characters';
import type { Team } from '../../data/schema';
import { getScript } from '../../data/scripts';
import { CharacterRow } from '../components/CharacterRow';
import { CHARACTER_TIPS, SCRIPT_ADVICE } from '../../data/guide/advice';

const TEAM_HEADINGS: ReadonlyArray<[Team, string]> = [
  ['townsfolk', 'Townsfolk'],
  ['outsider', 'Outsiders'],
  ['minion', 'Minions'],
  ['demon', 'Demon'],
];

/** A script's characters and abilities, for reference. */
export function ScriptOverview({ scriptId }: { scriptId: string }) {
  const back = useNavigation((s) => s.back);
  const navigate = useNavigation((s) => s.navigate);
  const script = getScript(scriptId);
  const characters = script.characterIds.map(getCharacter);

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <h1>{script.name}</h1>
      </header>

      {SCRIPT_ADVICE.some((a) => a.scriptId === scriptId) && (
        <button className="list-button" onClick={() => navigate({ name: 'guide', open: scriptId })}>
          <span className="action-text">
            New to {script.name}?
            <span className="action-hint">What it’s like, and making a good bag for it</span>
          </span>
          <span aria-hidden="true">›</span>
        </button>
      )}

      {TEAM_HEADINGS.map(([team, heading]) => (
        <section key={team}>
          <h2 className="section-title">{heading}</h2>
          <div className="list">
            {characters
              .filter((c) => c.team === team)
              .map((c) => (
                <CharacterRow
                  key={c.id}
                  character={c}
                  {...(CHARACTER_TIPS[c.id] && { tip: CHARACTER_TIPS[c.id] })}
                />
              ))}
          </div>
        </section>
      ))}
    </main>
  );
}
