import { useEffect, useState } from 'react';
import { useFriends } from '../../app/friends';
import { useNavigation } from '../../app/navigation';
import type { PreparedBag } from '../../app/persistence/db';
import { usePreparedBags } from '../../app/preparedBags';
import { getCharacter } from '../../data/characters';
import type { CharacterDef } from '../../data/schema';
import { getScript } from '../../data/scripts';
import { randomBag } from '../../engine/setup/bag';
import { legalTeamCounts, MAX_PLAYERS, MIN_PLAYERS, sameCounts } from '../../engine/setup/counts';
import { bagCounts, preparedBagProblem } from '../../engine/setup/preparedBags';
import { BagTokens } from '../components/BagTokens';
import { CharacterGrid } from '../components/CharacterGrid';
import { TeamCountsBar } from '../components/TeamCountsBar';

/**
 * Bags prepared ahead of time for a script, in the Storyteller's free time. Starting a game with
 * that many players offers them at the Characters step; once that game is over, the bag is gone.
 */
export function BagsScreen({ scriptId }: { scriptId: string }) {
  const back = useNavigation((s) => s.back);
  const script = getScript(scriptId);
  const { bags, load } = usePreparedBags();
  const tonight = useFriends((s) => s.friends?.filter((f) => f.active).length ?? 0);
  /** The bag being made or changed (null: the list). */
  const [editing, setEditing] = useState<PreparedBag | 'new' | null>(null);

  useEffect(() => {
    if (bags === null) void load();
  }, [bags, load]);

  const mine = (bags ?? []).filter((b) => b.scriptId === scriptId);
  const counts = [...new Set(mine.map((b) => b.playerCount))].sort((a, b) => a - b);

  if (editing) {
    return (
      <BagEditor
        scriptId={scriptId}
        bag={editing === 'new' ? null : editing}
        defaultCount={tonight >= MIN_PLAYERS && tonight <= MAX_PLAYERS ? tonight : 7}
        onDone={() => setEditing(null)}
      />
    );
  }

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <h1 className="grow">{script.name} bags</h1>
      </header>
      <p className="muted" style={{ margin: 0 }}>
        Prepare bags whenever you have time. When you start a game with that many players, pick one
        at the Characters step. Once that game is over, the bag is used up.
      </p>
      <button className="primary" onClick={() => setEditing('new')}>
        Prepare a new bag
      </button>
      {bags !== null && mine.length === 0 && (
        <p className="card muted" style={{ margin: 0 }}>
          No bags prepared for {script.name} yet.
        </p>
      )}
      {counts.map((n) => (
        <section key={n} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h2 className="section-title" style={{ margin: 0 }}>
            {n} players
          </h2>
          {mine
            .filter((b) => b.playerCount === n)
            .map((b) => (
              <button key={b.id} className="list-button prepared-bag" onClick={() => setEditing(b)}>
                <BagTokens characterIds={b.characterIds} />
                <span className="muted" style={{ fontSize: '0.85rem' }}>
                  Made {new Date(b.createdAt).toLocaleDateString()}
                  {b.usedBy && ' · in a game now'}
                </span>
              </button>
            ))}
        </section>
      ))}
    </main>
  );
}

/** Making or changing a prepared bag: how many players, then tap the characters. */
function BagEditor({
  scriptId,
  bag,
  defaultCount,
  onDone,
}: {
  scriptId: string;
  bag: PreparedBag | null;
  defaultCount: number;
  onDone: () => void;
}) {
  const script = getScript(scriptId);
  const save = usePreparedBags((s) => s.save);
  const remove = usePreparedBags((s) => s.remove);
  const [playerCount, setPlayerCount] = useState(bag?.playerCount ?? defaultCount);
  const [ids, setIds] = useState<string[]>(bag?.characterIds ?? []);
  /** The ones tapped in by hand: a random bag keeps them and fills the rest. */
  const [picks, setPicks] = useState<string[]>(bag?.characterIds ?? []);
  const [drunkBelieves, setDrunkBelieves] = useState<string | null>(bag?.drunkBelieves ?? null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const contents = { playerCount, characterIds: ids, drunkBelieves };
  const problem = preparedBagProblem(script, contents);
  const actual = bagCounts(ids);
  const legal = legalTeamCounts(playerCount, ids);
  const expected = legal.find((c) => sameCounts(c, actual)) ?? legal[0] ?? null;
  const scriptCharacters = script.characterIds.map(getCharacter);
  const drunkOptions = scriptCharacters.filter(
    (c) => c.team === 'townsfolk' && !ids.includes(c.id),
  );

  const toggle = (c: CharacterDef) => {
    setMessage(null);
    const removing = ids.includes(c.id);
    const next = removing ? ids.filter((id) => id !== c.id) : [...ids, c.id];
    setIds(next);
    setPicks(removing ? picks.filter((id) => id !== c.id) : [...picks, c.id]);
    if (!next.includes('drunk') || (drunkBelieves && next.includes(drunkBelieves))) {
      setDrunkBelieves(null);
    }
  };
  const randomise = () => {
    const result = randomBag(script, playerCount, { keep: picks, drunkBelieves });
    if ('problem' in result) {
      setMessage(result.problem);
      return;
    }
    setMessage(null);
    setIds(result.bag.characterIds);
    setDrunkBelieves(result.bag.drunkBelieves);
  };
  const changeCount = (n: number) => {
    setPlayerCount(Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, n)));
    setMessage(null);
  };

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={onDone} aria-label="Back">
          ‹
        </button>
        <h1 className="grow">{bag ? 'Change bag' : 'New bag'}</h1>
      </header>
      <div className="row" style={{ justifyContent: 'center', gap: 16 }}>
        <button
          className="icon-button"
          onClick={() => changeCount(playerCount - 1)}
          disabled={playerCount <= MIN_PLAYERS}
          aria-label="Fewer players"
        >
          −
        </button>
        <strong style={{ fontSize: '1.3rem' }}>{playerCount} players</strong>
        <button
          className="icon-button"
          onClick={() => changeCount(playerCount + 1)}
          disabled={playerCount >= MAX_PLAYERS}
          aria-label="More players"
        >
          +
        </button>
      </div>
      <div className="row">
        <p className="grow" style={{ margin: 0 }}>
          <strong>
            {ids.length}/{playerCount}
          </strong>{' '}
          <span className="muted">characters</span>
        </p>
        {ids.length > 0 && (
          <button
            className="chip"
            onClick={() => {
              setIds([]);
              setPicks([]);
              setDrunkBelieves(null);
              setMessage(null);
            }}
          >
            Clear
          </button>
        )}
        <button className="chip" onClick={randomise}>
          Random legal bag
        </button>
      </div>
      {message && <p className="notice warning">{message}</p>}
      <TeamCountsBar actual={actual} expected={expected} />
      <CharacterGrid
        choices={scriptCharacters.map((c) => ({
          character: c,
          selected: ids.includes(c.id),
          ...(ids.includes(c.id) && picks.includes(c.id) && { note: 'Your pick' }),
        }))}
        onPick={toggle}
      />
      {ids.includes('drunk') && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <strong>Which Townsfolk token goes in the bag instead of the Drunk?</strong>
          <CharacterGrid
            choices={drunkOptions.map((c) => ({ character: c, selected: drunkBelieves === c.id }))}
            onPick={(c) => setDrunkBelieves(c.id)}
          />
        </section>
      )}
      <div className="sticky-actions">
        {problem && ids.length > 0 && <p className="notice info">{problem}</p>}
        <button
          className="primary"
          disabled={problem !== null}
          style={{ opacity: problem ? 0.5 : 1 }}
          onClick={() => {
            save(scriptId, contents, bag?.id);
            onDone();
          }}
        >
          Save bag
        </button>
        {bag &&
          (confirmDelete ? (
            <div className="row">
              <button className="grow" onClick={() => setConfirmDelete(false)}>
                Keep it
              </button>
              <button
                className="grow danger-text"
                onClick={() => {
                  remove(bag.id);
                  onDone();
                }}
              >
                Delete bag
              </button>
            </div>
          ) : (
            <button className="danger-text" onClick={() => setConfirmDelete(true)}>
              Delete this bag
            </button>
          ))}
      </div>
    </main>
  );
}
