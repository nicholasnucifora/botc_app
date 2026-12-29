import { TROUBLE_BREWING, BAD_MOON_RISING, SECTS_AND_VIOLETS, type Script } from '../data/scripts';
import { mixedSheets } from '../engine/testing/mixedSheets';
import { MIN_PLAYERS } from '../engine/setup/counts';
import { Clock, Icon } from './Art';
import { Art, Face } from './People';
import { guests } from './sample';

const editions = [
  { script: TROUBLE_BREWING, icon: 'imp' },
  { script: BAD_MOON_RISING, icon: 'zombuul' },
  { script: SECTS_AND_VIOLETS, icon: 'vortox' },
];
const library = mixedSheets
  .slice(0, 8)
  .map((script) => ({ script, icon: script.characterIds[0]! }));

export function Attendance({
  coming,
  toggle,
}: {
  coming: string[];
  toggle: (name: string) => void;
}) {
  return (
    <>
      <p className="subtle">{coming.length} players · Storyteller stays the same</p>
      <div className="guest-grid">
        {guests.map((name) => (
          <button key={name} aria-pressed={coming.includes(name)} onClick={() => toggle(name)}>
            <Face name={name} />
            {name}
            {coming.includes(name) && <Icon name="check" size={16} />}
          </button>
        ))}
      </div>
      {coming.length < MIN_PLAYERS && (
        <p role="alert" className="note">
          Choose at least {MIN_PLAYERS} players to build a bag.
        </p>
      )}
    </>
  );
}

export function Home({
  open,
  resume,
  coming,
  edit,
  layout,
  art,
  query,
  search,
  expanded,
  showAll,
}: {
  open: (s: Script) => void;
  resume: () => void;
  coming: string[];
  edit: () => void;
  layout: number;
  art: number;
  query: string;
  search: (s: string) => void;
  expanded: boolean;
  showAll: (v: boolean) => void;
}) {
  const rows = library.filter((s) =>
    s.script.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const row = ({ script, icon }: (typeof editions)[number]) => (
    <button
      key={script.id}
      onClick={() => (coming.length < MIN_PLAYERS ? edit() : open(script))}
      aria-label={'Build a bag for ' + script.name}
    >
      <Art id={icon} />
      <strong>{script.name}</strong>
      <Icon name="next" size={18} />
    </button>
  );
  const tonight = (
    <section className="tonight">
      <div className="row section-head">
        <h2 className="rule">Tonight</h2>
        <button className="edit" onClick={edit}>
          <Icon name="edit" size={15} />
          Edit guests
        </button>
      </div>
      <button
        className="card attendance"
        onClick={edit}
        aria-label={'Edit attendance, ' + coming.length + ' players'}
      >
        <span className="host">
          <Face name="Robin" />
          <span>
            <small>Storyteller</small>
            <strong>Robin</strong>
          </span>
          <span>
            <Icon name="people" size={17} />
            {coming.length} players
            <Icon name="next" size={16} />
          </span>
        </span>
        <span className="roster">
          {coming.map((name) => (
            <span key={name}>
              <Face name={name} />
              {name}
            </span>
          ))}
        </span>
        {coming.length < MIN_PLAYERS && (
          <small>Choose at least {MIN_PLAYERS} guests to build a bag.</small>
        )}
      </button>
    </section>
  );
  const all = expanded || layout === 3 || layout === 1;
  const scripts = (
    <section className="custom">
      {layout === 3 || layout === 1 ? (
        <h2 className="rule">Custom sheets · {library.length}</h2>
      ) : (
        <button
          className="secondary library-toggle"
          aria-expanded={all}
          onClick={({ currentTarget }) => {
            showAll(!all);
            if (!all) requestAnimationFrame(() => currentTarget.scrollIntoView({ block: 'start' }));
          }}
        >
          <Icon name="sheets" />
          Custom sheets <small>{library.length}</small>
          <Icon name="down" />
        </button>
      )}
      {all && (
        <>
          <label className="find">
            <Icon name="search" size={17} />
            <input
              type="search"
              aria-label="Find a custom sheet"
              placeholder="Find a custom sheet"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          {rows.length ? (
            <div className="card editions custom-rows">{rows.map(row)}</div>
          ) : (
            <p className="subtle">No sheets found.</p>
          )}
        </>
      )}
    </section>
  );
  const hero = (
    <section className={'hero art-' + art}>
      <div className="eyebrow">
        <i /> In progress
      </div>
      <h2>Trouble Brewing</h2>
      <p>
        Day 2 <b>·</b> Discussion{' '}
        <span>
          <b>·</b> 10 players
        </span>
      </p>
      <button className="primary" onClick={resume}>
        Resume game <Icon name="arrow" />
      </button>
      {art === 3 && (
        <div className="seal">
          <Clock />
        </div>
      )}
    </section>
  );
  const bases = (
    <section className="bases">
      <div className="row section-head">
        <h2 className="rule">New game</h2>
        <span className="subtle">Choose a script</span>
      </div>
      <div className="card editions">{editions.map(row)}</div>
    </section>
  );
  return (
    <div className={'home-layout home-' + layout}>
      <div className="mast">
        <Clock />
        <h1>Storyteller</h1>
        <span>
          <Icon name="pin" size={16} />
          Ravenswood House
        </span>
      </div>
      {layout === 0 ? (
        <>
          {hero}
          <div className="columns home">
            <div>
              {bases}
              {scripts}
            </div>
            {tonight}
          </div>
        </>
      ) : layout === 1 ? (
        <>
          <div className="columns spotlight">
            {hero}
            {tonight}
          </div>
          {bases}
          {scripts}
        </>
      ) : layout === 2 ? (
        <>
          <div className="columns gathering">
            {tonight}
            {hero}
          </div>
          <div className="columns home">
            {bases}
            {scripts}
          </div>
        </>
      ) : (
        <div className="columns ledger">
          <div>
            {hero}
            {tonight}
          </div>
          <div>
            {bases}
            {scripts}
          </div>
        </div>
      )}
    </div>
  );
}
