import { useEffect, useState } from 'react';
import { TROUBLE_BREWING, type Script } from '../data/scripts';
import { randomBag } from '../engine/setup/bag';
import { HoldButton } from '../ui/components/HoldButton';
import { Home, Attendance, type Session, type HomeAction } from './Home';
import { Sheet } from './Sheet';
import { Bag } from './Bag';
import { Day, SeatInfo } from './Day';
import { Night } from './Night';
import { Panel, Toolbar } from './Controls';
import {
  players,
  nightStep,
  artKeys,
  backgrounds,
  defaultArt,
  pages,
  letters,
  sizes,
  heights,
  type Page,
} from './sample';

import { readPreviewLink, previewLink } from './links';

const { initial, number: initialNumber } = readPreviewLink(location);
const release = new URLSearchParams(location.search).get('release');
const wide = window.matchMedia('(min-width: 880px)');
const defaultLooks = pages.map((_, i) => {
  const chosen = letters.indexOf(initial.get('looks')?.toUpperCase().charAt(i) ?? '');
  return chosen < 0 ? letters.indexOf('BADA'[i]!) : chosen;
});
const width = Number(initial.get('mobile'));

type DayChange =
  { spent: number[] } | { secondsAdded: number } | { running: boolean; nominations?: boolean };

function toggleId(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id];
}

export function Preview() {
  const [page, show] = useState<Page>(pages.find((p) => p === initial.get('page')) ?? 'home');
  const [light, theme] = useState(initial.get('theme') === 'light');
  const [compare, split] = useState(initial.has('compare'));
  const [desktop, resize] = useState(wide.matches);
  const both = compare && desktop;
  const [looks, setLooks] = useState(defaultLooks);
  const layout = looks[pages.indexOf(page)]!;
  const [background, setBackground] = useState(
    backgrounds.find((b) => b === initial.get('paper')) ?? backgrounds[0],
  );
  const [art, paint] = useState(artKeys.indexOf(initial.get('art') ?? ''));
  const [size, device] = useState(sizes.includes(width) ? width : 0);
  const phone = desktop ? size : 0;
  const [tokens, mark] = useState(!initial.has('quiet'));
  const [absent, skip] = useState(initial.has('dead'));
  const [poisoned, poison] = useState(initial.has('poisoned'));
  const [wake, setWake] = useState('empath');
  const [invited, invite] = useState(players.map((p) => p.name));
  const [panelLight, panelTheme] = useState(false);
  const [panel, setPanel] = useState<HomeAction | { kind: 'guide' | 'clear' } | null>(null);
  const [session, setSession] = useState<Session | null>({
    script: TROUBLE_BREWING,
    stage: 'day',
    count: players.length,
  });
  const [purpose, mode] = useState<'prepare' | 'host'>();
  const [setup, remember] = useState<{ bag: string[]; pins: string[]; problem: string } | null>(
    null,
  );
  const [added, append] = useState(0);
  const [query, search] = useState<string | null>(null);
  const [opened, setOpened] = useState<string[]>([]);
  const [homeAbilities, showAbilities] = useState<string[]>([]);
  const [saved, setSaved] = useState<
    { script: Script; count: number; bag: string[]; pins: string[]; draft: boolean }[]
  >([]);
  const [editing, editSaved] = useState<number | null>(null);
  const [count, setCount] = useState(players.length);
  const [spent, spend] = useState([3]);
  const [script, setScript] = useState(TROUBLE_BREWING);
  const [bag, select] = useState(players.map((p) => p.role));
  const [pins, pin] = useState<string[]>([]);
  const [problem, warn] = useState('');
  const [abilities, expand] = useState(false);
  const [privateView, reveal] = useState(false);
  const [person, focus] = useState<number | null>(null);
  const [nominations, nominate] = useState(false);
  const [seconds, tick] = useState(272);
  const [running, run] = useState(false);
  const [answer, pick] = useState<number | null>(initialNumber ?? (poisoned ? null : 1));
  const [handoff, hand] = useState(initialNumber);
  const [days, setDays] = useState<DayChange[]>([]);
  const [wakes, setWakes] = useState<{ wake: string; answer: number | null }[]>([]);
  function rememberDay(change: DayChange) {
    setDays([...days, change]);
  }
  function undoDay() {
    const prior = days.at(-1);
    if (!prior) return;
    // Votes and minute adjustments must not rewind elapsed discussion time.
    if ('spent' in prior) spend(prior.spent);
    else if ('secondsAdded' in prior) tick((s) => s - prior.secondsAdded);
    else {
      run(prior.running);
      if (prior.nominations !== undefined) nominate(prior.nominations);
    }
    setDays(days.slice(0, -1));
  }
  function rewind(role: string) {
    setWake(role);
    top();
  }
  function goToWake(role: string) {
    if (role === wake) return;
    setWakes([...wakes, { wake, answer }]);
    rewind(role);
  }
  function finishHandoff() {
    hand(null);
    show('night');
    const { next } = nightStep(wake, absent);
    if (next) goToWake(next.role);
  }
  function undoNight() {
    const prior = wakes.at(-1);
    if (!prior) return;
    rewind(prior.wake);
    pick(prior.answer);
    setWakes(wakes.slice(0, -1));
  }

  useEffect(() => {
    // Pasting a different preset into the same tab only changes its fragment.
    const reopen = () => location.reload();
    window.addEventListener('hashchange', reopen);
    const adapt = () => resize(wide.matches);
    const hide = () => {
      if (document.hidden) {
        reveal(false);
        focus(null);
      }
    };
    wide.addEventListener('change', adapt);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener('hashchange', reopen);
      wide.removeEventListener('change', adapt);
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams({ page });
    if (light) params.set('theme', 'light');
    if (compare) params.set('compare', '1');
    params.set('looks', looks.map((i) => letters[i]).join(''));
    if (size) params.set('mobile', String(size));
    if (background !== backgrounds[0]) params.set('paper', background);
    if (art >= 0) params.set('art', artKeys[art]!);
    if (poisoned) params.set('poisoned', '1');
    if (absent) params.set('dead', '1');
    if (!tokens) params.set('quiet', '1');
    history.replaceState(null, '', previewLink(location.pathname, params, handoff, release));
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', light && !both && handoff === null ? '#faf5e9' : '#16141b');
  }, [page, light, compare, both, handoff, looks, size, art, background, poisoned, absent, tokens]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => tick((n) => n - 1), 1000);
    return () => clearInterval(timer);
  }, [running]);

  function top() {
    window.scrollTo(0, 0);
    document.querySelectorAll('.canvas').forEach((el) => el.scrollTo(0, 0));
  }
  function change(i: number) {
    // Leave the same characters, reminder or number choices in view for comparison.
    setLooks(looks.map((l, j) => (pages[j] === page ? i : l)));
  }
  function navigate(p: Page) {
    show(p);
    reveal(false);
    focus(null);
    run(false);
    top();
  }
  function fill(s: Script, keep: string[], total = count) {
    const result = randomBag(s, total, { keep });
    if ('bag' in result) {
      select(result.bag.characterIds);
      pin(keep);
      warn('');
    } else warn(result.problem);
  }
  function open(s: Script, task: 'prepare' | 'host', total: number, resume = false) {
    if (task === 'host' && !resume && session) return;
    if (task === 'prepare' && purpose === 'host' && session?.stage === 'setup')
      remember({ bag, pins, problem });
    if (task === 'host' && !resume) setSession({ script: s, stage: 'setup', count: total });
    setPanel(null);
    mode(task);
    setScript(s);
    expand(false);
    setCount(total);
    editSaved(null);
    if (resume && setup) {
      select(setup.bag);
      pin(setup.pins);
      warn(setup.problem);
      remember(null);
    } else {
      clear();
      fill(s, [], total);
    }
    navigate('bag');
  }
  function reopen(index: number) {
    const entry = saved[index]!;
    if (purpose === 'host' && session?.stage === 'setup') remember({ bag, pins, problem });
    mode('prepare');
    editSaved(index);
    setScript(entry.script);
    setCount(entry.count);
    select(entry.bag);
    pin(entry.pins);
    warn('');
    expand(false);
    navigate('bag');
  }
  function resume() {
    if (!session) return;
    setPanel(null);
    if (session.stage === 'day') navigate('day');
    else if (purpose === 'host') navigate('bag');
    else open(session.script, 'host', session.count, true);
  }

  function save(draft: boolean) {
    const entry = { script, count, bag, pins, draft };
    setSaved(
      editing === null ? [...saved, entry] : saved.map((s, i) => (i === editing ? entry : s)),
    );
    editSaved(editing ?? saved.length);
    navigate('home');
  }
  function toggle(id: string) {
    const remove = bag.includes(id);
    select(remove ? bag.filter((i) => i !== id) : [...bag, id]);
    pin(remove ? pins.filter((i) => i !== id) : [...pins, id]);
    warn('');
  }
  function clear() {
    pin([]);
    select([]);
    warn('');
  }
  if (handoff !== null)
    return (
      <main className="handoff" style={phone ? { maxWidth: phone } : undefined}>
        <span className="eyebrow">Your number</span>
        <strong>{handoff}</strong>
        <HoldButton label="Return to Storyteller" onComplete={finishHandoff} />
      </main>
    );

  const showScreen = (tone: string) => {
    const info = () => {
      panelTheme(tone === 'light');
      setPanel({ kind: 'guide' });
    };
    switch (page) {
      case 'home':
        return (
          <Home
            host={(s) => open(s, 'host', invited.length)}
            resume={resume}
            {...{ layout, query, search, session, added, opened, saved, reopen }}
            inspect={(id) => setOpened(toggleId(opened, id))}
            abilities={homeAbilities}
            expand={(id) => showAbilities(toggleId(homeAbilities, id))}
            add={() => append(added + 1)}
            art={art < 0 ? defaultArt : art}
            coming={invited}
            showPanel={(action) => {
              panelTheme(tone === 'light');
              setPanel(action);
            }}
          />
        );
      case 'bag':
        return (
          <Bag
            {...{
              script,
              purpose,
              bag,
              abilities,
              expand,
              problem,
              toggle,
              clear: () => {
                panelTheme(tone === 'light');
                setPanel({ kind: 'clear' });
              },
              layout,
              count,
              save,
            }}
            random={() => fill(script, pins)}
            back={() => navigate('home')}
          />
        );
      case 'day':
        return (
          <Day
            {...{
              privateView,
              person,
              focus: (i: number) => {
                panelTheme(tone === 'light');
                focus(i);
              },
              nominations,
              seconds,
              running,
              layout,
              tokens,
              spent,
            }}
            info={info}
            undo={days.length ? undoDay : undefined}
            adjust={(n) => {
              rememberDay({ secondsAdded: n });
              tick((s) => s + n);
            }}
            pause={() => {
              rememberDay({ running });
              run(!running);
            }}
            hide={() => {
              reveal(!privateView);
              focus(null);
            }}
            switchStage={() => {
              rememberDay({ running, nominations });
              nominate(!nominations);
              run(false);
              focus(null);
            }}
            back={() => navigate('home')}
          />
        );
      case 'night':
        return (
          <Night
            {...{ answer, layout, poisoned, info, rewind }}
            undo={wakes.length ? undoNight : undefined}
            pick={(n) => {
              if (n !== answer) setWakes([...wakes, { wake, answer }]);
              pick(n);
            }}
            wake={wake}
            go={goToWake}
            deadMonk={absent}
            share={() => {
              window.scrollTo(0, 0);
              hand(answer);
            }}
            back={() => navigate('home')}
          />
        );
    }
  };
  return (
    <div className="studio" data-tone={light && !both ? 'light' : 'dark'}>
      <Toolbar
        {...{
          page,
          navigate,
          layout,
          change,
          desktop,
          phone,
          both,
          light,
          art,
          paint,
          background,
          setBackground,
          tokens: privateView ? tokens : null,
          poisoned,
        }}
        device={(v) => {
          device(v);
          top();
        }}
        setTone={(s) => {
          split(s === 'compare');
          if (s !== 'compare') theme(s === 'light');
        }}
        mark={() => mark(!tokens)}
        deadMonk={absent}
        skip={() => {
          if (wake === 'monk') rewind('empath');
          setWakes([]);
          skip(!absent);
        }}
        poison={() => {
          setWakes([]);
          rewind('empath');
          poison(!poisoned);
          pick(poisoned ? 1 : null);
        }}
      />
      <div
        className={'panes' + (both ? ' compare' : '') + (phone ? ' mobile' : '')}
        style={
          phone
            ? { gridTemplateColumns: 'repeat(' + (both ? 2 : 1) + ', ' + phone + 'px)' }
            : undefined
        }
      >
        {(both ? ['dark', 'light'] : [light ? 'light' : 'dark']).map((tone) => (
          <div
            key={tone}
            className="canvas"
            data-paper={background}
            data-tone={tone}
            style={phone ? { height: heights[phone] } : undefined}
            onScroll={
              phone && both
                ? (event) => {
                    const pane = event.currentTarget;
                    const other = pane.nextElementSibling ?? pane.previousElementSibling;
                    if (other && other.scrollTop !== pane.scrollTop)
                      other.scrollTop = pane.scrollTop;
                  }
                : undefined
            }
          >
            <main aria-label={tone + ' preview'}>{showScreen(tone)}</main>
          </div>
        ))}
      </div>
      {panel?.kind === 'guide' && (
        <Panel title="Trouble Brewing" width={phone} light={panelLight} done={() => setPanel(null)}>
          <Sheet script={TROUBLE_BREWING} abilities={true} />
        </Panel>
      )}
      {panel?.kind === 'busy' && session && (
        <Panel
          title={session.stage === 'day' ? 'Game in progress' : 'Setup in progress'}
          width={phone}
          light={panelLight}
          done={() => setPanel(null)}
          closeLabel="Close"
        >
          <p>
            <strong>{session.script.name}</strong>
            {session.stage === 'day'
              ? ' needs to end before you can host another game here.'
              : ' is still in setup. Cancel setup or finish that game before hosting another.'}
          </p>
          <div className="busy-actions">
            <button className="secondary" onClick={resume}>
              Resume {session.stage === 'day' ? 'game' : 'setup'}
            </button>
            <button className="secondary" onClick={() => setPanel({ ...panel, kind: 'prepare' })}>
              Prepare a bag instead
            </button>
          </div>
        </Panel>
      )}
      {panel?.kind === 'clear' && (
        <Panel
          title="Clear this bag?"
          closeLabel="Cancel"
          width={phone}
          light={panelLight}
          done={() => setPanel(null)}
        >
          <p>
            This removes{' '}
            {bag.length === 1
              ? 'the selected character'
              : 'all ' + bag.length + ' selected characters'}{' '}
            from this {script.name} bag.
          </p>
          <button
            className="secondary confirm-end"
            onClick={() => {
              clear();
              setPanel(null);
            }}
          >
            Clear bag
          </button>
        </Panel>
      )}
      {panel?.kind === 'end' && session && (
        <Panel
          title={session.stage === 'day' ? 'End this game?' : 'Cancel this setup?'}
          closeLabel="Keep it"
          width={phone}
          light={panelLight}
          done={() => setPanel(null)}
        >
          <p>{session.script.name} will close in this preview. No results will be saved.</p>
          <button
            className="secondary confirm-end"
            onClick={() => {
              setPanel(null);
              setSession(null);
              remember(null);
              if (purpose === 'host') mode(undefined);
            }}
          >
            {' '}
            {session.stage === 'day' ? 'End game' : 'Cancel setup'}
          </button>
        </Panel>
      )}
      {panel?.kind === 'prepare' && (
        <Panel
          title="Prepare a bag"
          closeLabel="Cancel"
          width={phone}
          light={panelLight}
          done={() => setPanel(null)}
        >
          <strong>{panel.script.name}</strong>
          <p className="subtle">How many players will this bag be for?</p>
          <div className="sample-sizes">
            {panel.sizes.map((n) => (
              <button
                className="secondary"
                key={n}
                onClick={() => open(panel.script, 'prepare', n)}
              >
                {n}
              </button>
            ))}
          </div>
        </Panel>
      )}
      {panel?.kind === 'guests' && (
        <Panel
          title="Who’s playing next?"
          width={phone}
          light={panelLight}
          done={() => setPanel(null)}
        >
          <Attendance
            coming={invited}
            toggle={(name) =>
              invite(
                invited.includes(name) ? invited.filter((n) => n !== name) : [...invited, name],
              )
            }
          />
        </Panel>
      )}
      {person !== null && (
        <Panel title="Seat details" width={phone} light={panelLight} done={() => focus(null)}>
          <SeatInfo
            index={person}
            privateView={privateView}
            spent={spent.includes(person)}
            vote={() => {
              rememberDay({ spent });
              spend(
                spent.includes(person) ? spent.filter((i) => i !== person) : [...spent, person],
              );
            }}
          />
        </Panel>
      )}
    </div>
  );
}
