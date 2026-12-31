import { DesignSwitch } from '../components/DesignSwitch';
import { useState } from 'react';
import { useNavigation } from '../../app/navigation';
import { getCharacter } from '../../data/characters';
import { unsupportedIds } from '../../data/scripts/custom';
import { SheetActions } from './PlayerSheet';
import type { Script } from '../../data/scripts';
import { publicJinxes } from '../../engine/setup/jinxes';
import { JinxList } from '../components/JinxList';
import { MissingRoles, RoleSections } from './RoleSections';
import { SCRIPT_ADVICE } from '../../data/guide/advice';
import { Sheet } from '../components/Sheet';
import { CharacterDetails } from './GuideScreen';

/** A script's characters and abilities, for reference: tap one for how to run it. */
export function ScriptOverview({ script, archived }: { script: Script; archived: boolean }) {
  const back = useNavigation((s) => s.back);
  const navigate = useNavigation((s) => s.navigate);
  const scriptId = script.id;
  const pairs = unsupportedIds(script).length ? [] : publicJinxes(script);
  /** A character tapped for how to run it. */
  const [reading, setReading] = useState<string | null>(null);

  return (
    <main className="screen folio">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <div className="folio-title">
          <h1>{script.name}</h1>
          {script.author && <em>by {script.author}</em>}
        </div>
        <DesignSwitch />
      </header>

      <MissingRoles script={script} />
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

      <RoleSections script={script} read={setReading} />
      {pairs.length > 0 && (
        <section className="card">
          <h2 className="section-title">Djinn · Every game on this sheet</h2>
          <JinxList pairs={pairs} />
        </section>
      )}
      {reading && (
        <Sheet label={getCharacter(reading).name} onClose={() => setReading(null)}>
          <CharacterDetails id={reading} />
        </Sheet>
      )}
    </main>
  );
}
