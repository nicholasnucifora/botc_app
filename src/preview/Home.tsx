import type { Script } from '../data/scripts';
import { catalog, guests } from './sample';
import { Icon } from './Art';
import { Face } from './People';
import { HomeTitle, NextGame, SessionCard, ScriptList } from '../ui/components/HomeLayout';
import { readyFor, type Saved } from './bagExamples';

export type Session = { script: Script; count: number; stage: 'day' | 'setup' };
export type HomeAction =
  | { kind: 'prepare' | 'busy' | 'host'; script: Script; sizes: number[] }
  | { kind: 'end' }
  | { kind: 'guests' };

export function Attendance({
  coming,
  toggle,
}: {
  coming: string[];
  toggle: (name: string) => void;
}) {
  return (
    <>
      <p className="subtle">
        {coming.length} {coming.length === 1 ? 'player' : 'players'} · Storyteller stays the same
      </p>
      <div className="guest-grid">
        {guests.map((name) => (
          <button key={name} aria-pressed={coming.includes(name)} onClick={() => toggle(name)}>
            <Face name={name} />
            {name}
            {coming.includes(name) && <Icon name="check" size={16} />}
          </button>
        ))}
      </div>
    </>
  );
}

export function Home({
  opened,
  inspect,
  abilities,
  expand,
  saved,
  host,
  resume,
  coming,
  showPanel,
  query,
  search,
  session,
  added,
  add,
}: {
  opened: string[];
  inspect: (id: string) => void;
  abilities: string[];
  expand: (id: string) => void;
  saved: Saved[];
  host: (s: Script) => void;
  resume: () => void;
  coming: string[];
  showPanel: (action: HomeAction) => void;
  query: string | null;
  search: (s: string | null) => void;
  session: Session | null;
  added: number;
  add: () => void;
}) {
  const visible = catalog.slice(0, 11 + added);
  const rows = visible.filter(({ script }) =>
    script.name.toLowerCase().includes(query?.trim().toLowerCase() ?? ''),
  );
  const edit = () => showPanel({ kind: 'guests' });
  const person = (name: string) => ({ id: name, name, face: <Face name={name} /> });
  return (
    <div className="home-layout" data-design="Rose">
      <HomeTitle location="Ravenswood House" />
      <div className="columns spotlight">
        {session ? (
          <SessionCard
            count={session.count}
            session={{
              name: session.script.name,
              phase: session.stage === 'day' ? 'Day 2 · Discussion' : 'Game setup',
              setup: session.stage === 'setup',
              resume,
              end: () => showPanel({ kind: 'end' }),
            }}
          />
        ) : (
          <SessionCard
            count={coming.length}
            canHost={catalog.some(({ sizes }) => sizes.includes(coming.length))}
          />
        )}
        <NextGame coming={coming.map(person)} storyteller={person('Robin')} edit={edit} />
      </div>
      <ScriptList
        {...{ opened, inspect, abilities, expand, query, search }}
        count={coming.length}
        busy={!!session}
        start={(script, sizes, hasBag) => {
          if (session) showPanel({ kind: 'busy', script, sizes });
          else if (!sizes.includes(coming.length)) edit();
          else if (hasBag) showPanel({ kind: 'host', script, sizes });
          else host(script);
        }}
        rows={rows.map(({ script, sizes }) => {
          const ready = readyFor(saved, script, coming.length).map(({ name, total }) => ({
            ...person(name),
            total,
          }));
          return {
            id: script.id,
            name: script.name,
            script,
            sizes,
            ready,
            prepare: () => showPanel({ kind: 'prepare', script, sizes }),
          };
        })}
      >
        {query === null && catalog[visible.length] && (
          <button
            className="add-sample"
            onClick={({ currentTarget }) => {
              const area = currentTarget.closest('section');
              add();
              requestAnimationFrame(() =>
                area?.querySelector('li:last-child')?.scrollIntoView({ block: 'nearest' }),
              );
            }}
          >
            + Add sample sheet
          </button>
        )}
      </ScriptList>
    </div>
  );
}
