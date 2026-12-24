import { useState } from 'react';
import { useNavigation } from '../../app/navigation';
import { getCharacter } from '../../data/characters';
import type { Team } from '../../data/schema';
import { SheetActions } from './PlayerSheet';
import type { Script } from '../../data/scripts';
import { publicJinxes } from '../../engine/setup/jinxes';
import { JinxList } from '../components/JinxList';
import { CharacterRow } from '../components/CharacterRow';
import { SCRIPT_ADVICE } from '../../data/guide/advice';
import { CHARACTER_GUIDE } from '../../data/guide/characters';
import { Sheet } from '../components/Sheet';
import { CharacterDetails } from './GuideScreen';

const TEAM_HEADINGS: ReadonlyArray<[Team, string]> = [
  ['townsfolk', 'Townsfolk'],
  ['outsider', 'Outsiders'],
  ['minion', 'Minions'],
  ['demon', 'Demons'],
];

/** A script's characters and abilities, for reference: tap one for how to run it. */
export function ScriptOverview({ script, archived }: { script: Script; archived: boolean }) {
  const back = useNavigation((s) => s.back);
  const navigate = useNavigation((s) => s.navigate);
  const scriptId = script.id;
  const characters = script.characterIds.map(getCharacter);
  const pairs = publicJinxes(script);
  /** A character tapped for how to run it. */
  const [reading, setReading] = useState<string | null>(null);

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <h1>{script.name}</h1>
      </header>

      <SheetActions script={script} archived={archived} />
      {SCRIPT_ADVICE.some((a) => a.scriptId === scriptId) && (
        <button className="list-button" onClick={() => navigate({ name: 'guide', open: scriptId })}>
          <span className="action-text">
            New to {script.name}?
            <span className="action-hint">What it’s like, and example bags</span>
          </span>
          <span aria-hidden="true">›</span>
        </button>
      )}

      {pairs.length > 0 && (
        <section className="card">
          <h2 className="section-title">Djinn · Every game on this sheet</h2>
          <JinxList pairs={pairs} />
        </section>
      )}
      {TEAM_HEADINGS.map(
        ([team, heading]) =>
          characters.some((c) => c.team === team) && (
            <section key={team}>
              <h2 className="section-title">{heading}</h2>
              <div className="list">
                {characters
                  .filter((c) => c.team === team)
                  .map((c) => (
                    <CharacterRow
                      key={c.id}
                      character={c}
                      {...(CHARACTER_GUIDE[c.id] && { tip: CHARACTER_GUIDE[c.id]!.tip })}
                      onClick={() => setReading(c.id)}
                    />
                  ))}
              </div>
            </section>
          ),
      )}
      {reading && (
        <Sheet label={getCharacter(reading).name} onClose={() => setReading(null)}>
          <CharacterDetails id={reading} />
        </Sheet>
      )}
    </main>
  );
}
