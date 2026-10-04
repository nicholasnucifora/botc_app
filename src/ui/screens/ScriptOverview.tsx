import { useGameStore } from '../../app/gameStore';
import { useNavigation } from '../../app/navigation';
import { getCharacter } from '../../data/characters';
import type { Team } from '../../data/schema';
import { getScript } from '../../data/scripts';
import { CharacterRow } from '../components/CharacterRow';

const TEAM_HEADINGS: ReadonlyArray<[Team, string]> = [
  ['townsfolk', 'Townsfolk'],
  ['outsider', 'Outsiders'],
  ['minion', 'Minions'],
  ['demon', 'Demon'],
];

/** A script's characters, and where a new game starts. */
export function ScriptOverview({ scriptId }: { scriptId: string }) {
  const { back, navigate } = useNavigation();
  const create = useGameStore((s) => s.create);
  const script = getScript(scriptId);
  const characters = script.characterIds.map(getCharacter);

  const start = () => {
    const gameId = create(script.id);
    navigate({ name: 'setup', gameId, step: 'players' });
  };

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <h1>{script.name}</h1>
      </header>

      <button className="primary" onClick={start}>
        Start a new game
      </button>

      {TEAM_HEADINGS.map(([team, heading]) => (
        <section key={team}>
          <h2 className="section-title">{heading}</h2>
          <div className="list">
            {characters
              .filter((c) => c.team === team)
              .map((c) => (
                <CharacterRow key={c.id} character={c} />
              ))}
          </div>
        </section>
      ))}
    </main>
  );
}
