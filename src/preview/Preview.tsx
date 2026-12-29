import { useEffect, useState } from 'react';
import { TROUBLE_BREWING, type Script } from '../data/scripts';
import { randomBag } from '../engine/setup/bag';
import { HoldButton } from '../ui/components/HoldButton';
import { Icon } from './Art';
import { Home, Bag, Day, Night, type Team } from './Screens';
import { players } from './sample';

const pages = ['home', 'bag', 'day', 'night'] as const;
type Page = (typeof pages)[number];
const initial = new URLSearchParams(location.search);
const wide = window.matchMedia('(min-width: 880px)');

export function Preview() {
  const [page, show] = useState<Page>(pages.find((p) => p === initial.get('page')) ?? 'home');
  const [light, theme] = useState(initial.get('theme') === 'light');
  const [compare, split] = useState(initial.has('compare'));
  const [desktop, resize] = useState(wide.matches);
  const both = compare && desktop;
  const [script, setScript] = useState(TROUBLE_BREWING);
  const [bag, select] = useState(players.map((p) => p.role));
  const [pins, pin] = useState<string[]>([]);
  const [problem, warn] = useState('');
  const [team, filter] = useState<Team>('townsfolk');
  const [abilities, expand] = useState(false);
  const [privateView, reveal] = useState(false);
  const [person, focus] = useState<number | null>(null);
  const [nominations, nominate] = useState(false);
  const [seconds, tick] = useState(272);
  const [running, run] = useState(false);
  const [answer, pick] = useState(1);
  const [handoff, hand] = useState(
    ['0', '1', '2'].includes(location.hash.slice(1)) ? Number(location.hash.slice(1)) : null,
  );

  useEffect(() => {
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
      wide.removeEventListener('change', adapt);
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams({ page });
    if (light) params.set('theme', 'light');
    if (compare) params.set('compare', '1');
    history.replaceState(
      null,
      '',
      '?' + params.toString() + (handoff === null ? '' : '#' + handoff),
    );
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', light && !both && handoff === null ? '#faf5e9' : '#16141b');
  }, [page, light, compare, both, handoff]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => tick((n) => n - 1), 1000);
    return () => clearInterval(timer);
  }, [running]);

  function navigate(p: Page) {
    show(p);
    reveal(false);
    focus(null);
    run(false);
    window.scrollTo(0, 0);
  }
  function fill(s: Script, keep: string[]) {
    const result = randomBag(s, players.length, { keep });
    if ('bag' in result) {
      select(result.bag.characterIds);
      pin(keep);
      warn('');
    } else warn(result.problem);
  }
  function open(s: Script) {
    setScript(s);
    filter('townsfolk');
    expand(false);
    fill(s, []);
    navigate('bag');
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
      <main className="handoff">
        <span className="eyebrow">Your number</span>
        <strong>{handoff}</strong>
        <HoldButton label="Return to Storyteller" onComplete={() => hand(null)} />
      </main>
    );

  const showScreen = () => {
    switch (page) {
      case 'home':
        return <Home open={open} resume={() => navigate('day')} />;
      case 'bag':
        return (
          <Bag
            {...{ script, bag, team, filter, abilities, expand, problem, toggle, clear }}
            random={() => fill(script, pins)}
            back={() => navigate('home')}
          />
        );
      case 'day':
        return (
          <Day
            {...{ privateView, person, focus, nominations, seconds, running }}
            adjust={(n) => tick((s) => s + n)}
            pause={() => run(!running)}
            hide={() => {
              reveal(!privateView);
              focus(null);
            }}
            switchStage={() => {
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
            {...{ answer, pick }}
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
      <header className="bar">
        <div className="bar-inner">
          <div className="brand">
            <span className="star" aria-hidden="true">
              ✦
            </span>
            Design preview<small>Sample data</small>
          </div>
          <nav aria-label="Preview screens">
            {pages.map((p) => (
              <button key={p} aria-pressed={page === p} onClick={() => navigate(p)}>
                <Icon name={p} size={17} />
                {p}
              </button>
            ))}
          </nav>
          <div className="options" role="group" aria-label="Appearance">
            <button
              aria-pressed={!light && !both}
              onClick={() => {
                theme(false);
                split(false);
              }}
            >
              <Icon name="night" size={17} />
              Dark
            </button>
            <button
              aria-pressed={light && !both}
              onClick={() => {
                theme(true);
                split(false);
              }}
            >
              <Icon name="day" size={17} />
              Light
            </button>
            {desktop && (
              <button aria-pressed={both} onClick={() => split(!compare)}>
                <Icon name="split" size={17} />
                Compare
              </button>
            )}
          </div>
        </div>
      </header>
      <div className={both ? 'panes compare' : 'panes'}>
        {(both ? ['dark', 'light'] : [light ? 'light' : 'dark']).map((tone) => (
          <div key={tone} className="canvas" data-tone={tone}>
            <main aria-label={tone + ' preview'}>{showScreen()}</main>
          </div>
        ))}
      </div>
    </div>
  );
}
