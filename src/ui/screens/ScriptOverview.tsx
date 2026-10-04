import { useNavigation } from '../../app/navigation';
import { getCharacter } from '../../data/characters';
import type { CharacterDef, Team } from '../../data/schema';
import { SCRIPT_LISTINGS } from '../../data/scripts';
import { CharacterToken } from '../components/CharacterToken';

const TEAM_HEADINGS: ReadonlyArray<[Team, string]> = [
  ['townsfolk', 'Townsfolk'],
  ['outsider', 'Outsiders'],
  ['minion', 'Minions'],
  ['demon', 'Demon'],
];

/** Read-only view of a script's characters. Game setup starts from here in Phase 1. */
export function ScriptOverview({ scriptId }: { scriptId: string }) {
  const back = useNavigation((s) => s.back);
  const script = SCRIPT_LISTINGS.find((l) => l.id === scriptId)?.script;
  if (!script) throw new Error(`Script "${scriptId}" is not available`);
  const characters = script.characterIds.map(getCharacter);

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <h1>{script.name}</h1>
      </header>

      <p className="card" style={{ margin: 0 }}>
        Game setup comes next: seating, characters and night-1 prep.
      </p>

      {TEAM_HEADINGS.map(([team, heading]) => (
        <section key={team}>
          <h2 className="section-title">{heading}</h2>
          <ul className="list">
            {characters
              .filter((c) => c.team === team)
              .map((c) => (
                <CharacterRow key={c.id} character={c} />
              ))}
          </ul>
        </section>
      ))}
    </main>
  );
}

function CharacterRow({ character }: { character: CharacterDef }) {
  return (
    <li className="card" style={{ display: 'flex', gap: 12, alignItems: 'center', padding: 12 }}>
      <CharacterToken character={character} size={56} />
      <div>
        <div style={{ fontWeight: 600 }}>{character.name}</div>
        <div className="muted" style={{ fontSize: '0.9rem' }}>
          {character.ability}
        </div>
      </div>
    </li>
  );
}
