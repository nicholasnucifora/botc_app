import { InstallExample } from './InstallExample';
import { readPlayerScene, sceneIds } from './playerExamples';
import { lazy, Suspense, useEffect, useState, useMemo, useRef } from 'react';
import { veteransAlert } from '../app/alerts';
import { TROUBLE_BREWING, type Script } from '../data/scripts';
import { adjustCopies } from '../engine/setup/pope';
import {
  NO_EXTRAS,
  randomReadyBag,
  preparedBagProblem,
  type NightOneExtras,
} from '../engine/setup/preparedBags';
import {
  contents,
  initialBags,
  makeExample,
  emptyDetails,
  cleanDetails,
  type SampleBag,
  type Details,
} from './bagExamples';
import { Popups } from './Popups';
import { Library } from './Library';
import type { GameEvent } from '../engine/model/events';
import { dayScript, dayTable, nightReading, nightScript, type Speaker } from './situations';
import { HoldButton } from '../ui/components/HoldButton';
import { Home, Attendance, type Session, type HomeAction } from './Home';
import { browse } from './sample';
import { Info } from './Info';
import { freshChoice, readPass, type Pass } from './situations';
import { PickTwo, PassBack } from './Fortune';
import { Bag } from './Bag';
import { Day, SeatInfo } from './Day';
import { OtherPass, type Handoff } from './NightTools';
import { Night } from './Night';
import { Panel, Toolbar } from './Controls';
import {
  players,
  nightStep,
  readSituations,
  type Situations,
  pages,
  sizes,
  heights,
  type Page,
} from './sample';

import { readPreviewLink, previewLink } from './links';

const PlayerGallery = lazy(() => import('./PlayerGallery'));
const { initial, number: initialNumber } = readPreviewLink(location);
const initialLook = initial.get('look');
const initialPass = readPass(initial);
const release = new URLSearchParams(location.search).get('release');
const wide = window.matchMedia('(min-width: 880px)');
const sampleSession: Session = { script: TROUBLE_BREWING, stage: 'day', count: players.length };
const firstExamples = readSituations(initial);
function startsInNominations(scene: Situations['day']) {
  return (
    scene === 'virgin' ||
    scene === 'final' ||
    scene === 'tie' ||
    scene === 'voudon' ||
    scene === 'butcher'
  );
}
const nominationSeconds = 5 * 60;
function openingDay(scene: Situations['day']) {
  const nominations = startsInNominations(scene);
  const { silence } = dayTable(scene, nominations);
  const elapsed = scene === 'cue' ? silence - 5 : scene === 'busy' ? 208 : 0;
  return {
    nominations,

    seconds: nominations ? nominationSeconds : silence ? 480 - elapsed : 272,
    elapsed,
  };
}
const firstDay = openingDay(firstExamples.day);

const width = Number(initial.get('mobile'));

type DayChange =
  | { secondsAdded: number }
  | { previousHigh: number | null | undefined }
  | { butcher: true }
  | {
      running: boolean;
      log?: GameEvent[];
      discussion?: number;
      beforeExecution?: number | null | undefined;
    };

function toggleId(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id];
}

export function Preview() {
  const [page, show] = useState<Page>(pages.find((p) => p === initial.get('page')) ?? 'home');
  const [light, theme] = useState(initial.get('theme') === 'light');
  const [compare, split] = useState(initial.has('compare'));
  const [desktop, resize] = useState(wide.matches);
  const [scene, selectScene] = useState(readPlayerScene(initial.get('scene')));
  const [look, changeLook] = useState<'old' | 'new' | 'both'>(
    initialLook === 'both' || initialLook === 'old' ? initialLook : 'new',
  );
  const [revision, revise] = useState(0);
  const reset = () => revise((r) => r + 1);
  const playerLook = look === 'both' && !desktop ? 'new' : look;
  const both = desktop && (page === 'players' ? playerLook === 'both' : compare);
  const [size, device] = useState(sizes.includes(width) ? width : 0);
  const phone = desktop ? size : 0;
  const [tokens, mark] = useState(!initial.has('quiet'));
  const [absent, skip] = useState(initial.has('dead'));
  const [poisoned, poison] = useState(initial.has('poisoned'));
  const [examples, example] = useState(firstExamples);
  const [speaker, speak] = useState<Speaker>(null);
  const [fibbin, setFibbin] = useState(false);
  const [elapsed, elapse] = useState(firstDay.elapsed);
  const [wake, setWake] = useState(
    (initialPass || firstExamples.night === 'fortune') && initialNumber === null
      ? 'fortuneteller'
      : firstExamples.night === 'shabaloth'
        ? 'shabaloth'
        : firstExamples.night === 'start'
          ? 'poisoner'
          : 'empath',
  );
  const [invited, invite] = useState(players.map((p) => p.name));
  const [panelLight, panelTheme] = useState(false);
  const [panel, setPanel] = useState<HomeAction | { kind: 'clear' } | null>(null);
  const [reference, read] = useState(browse);
  const [from, returnTo] = useState<Page>('home');
  // Switching illustrations in the studio must not cancel a sample game or its setup.
  const [activeSession, setActiveSession] = useState(sampleSession);
  const [betweenGames, setBetweenGames] = useState(initial.get('session') === 'next');
  const session = betweenGames ? null : activeSession;
  type Editor = SampleBag & { maker: string; editing: number | null; purpose?: 'prepare' | 'host' };
  const fresh = (type: Situations['bag']): Editor => ({
    ...makeExample(type),
    maker: 'Robin',
    editing: null,
  });
  const [current, edit] = useState<Editor>(() => fresh('current'));
  const [demo, simulate] = useState<Editor>(() => fresh(firstExamples.bag));
  const [setup, remember] = useState<Editor | null>(null);
  const editor = examples.bag === 'current' ? current : demo;
  const update = examples.bag === 'current' ? edit : simulate;
  const { bag, count, script, details, purpose, maker } = editor;
  const [added, append] = useState(0);
  const [query, search] = useState<string | null>(null);
  const [opened, setOpened] = useState<string[]>([]);
  const [homeAbilities, showAbilities] = useState<string[]>([]);
  const [saved, setSaved] = useState(initialBags);
  const [log, setLog] = useState<GameEvent[]>([]);
  const [problem, warn] = useState('');
  const [abilities, expand] = useState(false);
  const [privateView, reveal] = useState(
    initial.get('page') === 'day' &&
      ['virgin', 'busy', 'poisonedSlayer', 'spentSlayer'].includes(firstExamples.day),
  );
  const [person, focus] = useState<number | null>(null);

  const [high, highest] = useState<number | null>();
  const [usedButcher, finishButcher] = useState(false);
  const [seconds, tick] = useState(firstDay.seconds);
  const [running, run] = useState(false);
  const [answer, pick] = useState<number | null>(
    initialNumber ?? nightReading(firstExamples.night, poisoned, null, false).result.truth,
  );
  const [pass, setPass] = useState<Pass | null>(initialPass);
  const [choice, changeChoice] = useState(() => ({
    ...freshChoice,
    answer: initialPass === 'yes' ? true : initialPass === 'no' ? false : null,
    pair: initialPass && initialPass !== 'choose' ? (initial.get('pair')?.split(',') ?? []) : [],
  }));
  const [handoff, hand] = useState(initialNumber);
  const [days, setDays] = useState<DayChange[]>([]);
  const [targets, selectTargets] = useState<string[]>([]);
  const [other, setOther] = useState<Handoff | null>(() =>
    initial.has('private') ? { kind: 'locked' } : null,
  );
  const [nightLog, changeNight] = useState<GameEvent[]>([]);
  const [wakes, setWakes] = useState<
    { wake: string; answer: number | null; nightLog: GameEvent[] }[]
  >([]);
  function applyNight(events: GameEvent[], advance: boolean) {
    setWakes([...wakes, { wake, answer, nightLog }]);
    const updated = [...nightLog, ...events];
    changeNight(updated);
    if (advance) {
      selectTargets([]);
      changeChoice(freshChoice);
    }
    const r = nightReading(examples.night, poisoned, speaker, fibbin, [], null, absent, updated);
    pick(r.result.truth);
    if (advance) rewind(nightStep(wake, absent, examples.night).next?.role ?? 'empath');
  }
  function rememberDay(change: DayChange) {
    setDays([...days, change]);
  }
  const table = useMemo(
    () => dayTable(examples.day, startsInNominations(examples.day), log),
    [examples.day, log],
  );
  const nominations = table.state.nominationsOpen;
  function record(events: GameEvent[]) {
    if (!events.length) return;
    // A Butcher's extra vote starts a fresh contest. Undo restores the previous high.
    if (events.some((e) => e.type === 'Executed')) {
      rememberDay({ log, running, beforeExecution: high });
      highest(null);
    } else rememberDay({ log, running });
    if (events.some((e) => e.type === 'GameEnded' || e.type === 'NightStarted')) run(false);
    setLog([...log, ...events]);
    focus(null);
  }
  function undoDay() {
    const prior = days.at(-1);
    if (!prior) return;
    // Votes and minute adjustments must not rewind elapsed discussion time.
    if ('previousHigh' in prior) highest(prior.previousHigh);
    else if ('butcher' in prior) finishButcher(false);
    else if ('secondsAdded' in prior) tick((s) => s - prior.secondsAdded);
    else {
      if ('beforeExecution' in prior) highest(prior.beforeExecution);
      if (prior.discussion !== undefined) {
        tick(prior.discussion);
        highest(undefined);
        finishButcher(false);
      }
      run(prior.running);
      if (prior.log) setLog(prior.log);
    }
    setDays(days.slice(0, -1));
  }
  function rewind(role: string) {
    selectTargets([]);
    setWake(role);
    top();
  }
  function goToWake(role: string) {
    if (role === wake) return;
    setWakes([...wakes, { wake, answer, nightLog }]);
    rewind(role);
  }
  function finishHandoff() {
    setPass(null);
    hand(null);
    show('night');
    const { next } = nightStep(wake, absent, examples.night);
    if (next) goToWake(next.role);
  }
  function undoNight() {
    const prior = wakes.at(-1);
    if (!prior) return;
    rewind(prior.wake);
    changeNight(prior.nightLog);
    pick(prior.answer);
    setWakes(wakes.slice(0, -1));
  }

  useEffect(() => {
    // Pasting a different preview into the same tab only changes its fragment.
    const reopen = () => location.reload();
    window.addEventListener('hashchange', reopen);
    const adapt = () => resize(wide.matches);
    const hide = () => {
      if (document.hidden) {
        setPanel(null);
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
    if (page === 'players') {
      params.set('scene', scene);
      params.set('look', look);
    }
    if (light) params.set('theme', 'light');
    if (compare) params.set('compare', '1');
    for (const [key, scene] of Object.entries(examples))
      if (scene !== 'current') params.set(key, scene);
    if (size) params.set('mobile', String(size));
    if (betweenGames) params.set('session', 'next');
    if (other) params.set('private', '1');
    if (pass) params.set('finn', pass);
    if (pass && pass !== 'choose') params.set('pair', choice.pair.join(','));
    if (poisoned) params.set('poisoned', '1');
    if (absent) params.set('dead', '1');
    if (!tokens) params.set('quiet', '1');
    history.replaceState(null, '', previewLink(location.pathname, params, handoff, release));
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        'content',
        page !== 'players' && light && !both && handoff === null && !pass && !other
          ? '#faf5e9'
          : '#16141b',
      );
  }, [
    page,
    scene,
    look,
    light,
    compare,
    both,
    handoff,
    size,
    betweenGames,
    poisoned,
    absent,
    tokens,
    examples,
    pass,
    other,
    choice,
  ]);

  // Both colour previews share the same timer and a single cue.
  const silence = table.silence;
  const previousElapsed = useRef(elapsed);
  useEffect(() => {
    if (!nominations && running && previousElapsed.current < silence && elapsed >= silence)
      veteransAlert({ sound: false, vibrate: true });
    previousElapsed.current = elapsed;
  }, [elapsed, running, silence, nominations]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      tick((n) => n - 1);
      if (!nominations) elapse((t) => t + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [running, nominations]);

  function top() {
    window.scrollTo(0, 0);
    document.querySelectorAll('.canvas').forEach((el) => el.scrollTo(0, 0));
  }
  function navigate(p: Page) {
    if (p === 'info') {
      if (page !== 'info') returnTo(page);
      read(browse);
      show(p);
      top();
      return;
    }
    // Leaving a saved bag should never turn the Bag tab into a shortcut past the maker check.
    if (
      (page === 'bag' || (page === 'info' && from === 'bag')) &&
      p !== 'bag' &&
      current.editing !== null
    ) {
      edit(fresh('current'));
      warn('');
    }
    show(p);
    reveal(false);
    focus(null);
    run(false);
    top();
  }
  function randomise(b: SampleBag) {
    const result = randomReadyBag(b.script, b.count, {
      keep: b.pins,
      storytellerCharacters: b.details.storytellerCharacters,
      outsiderChoices: b.details.outsiderChoices,
      drunkBelieves: b.details.drunkBelieves,
      now: b.details,
      picked: b.picked,
    });
    if ('problem' in result) {
      warn(result.problem);
      return b;
    }
    warn('');
    return {
      ...b,
      bag: result.bag.characterIds,
      picked: result.picked,
      details: { ...b.details, drunkBelieves: result.bag.drunkBelieves, ...result.extras },
    };
  }
  function open(
    s: Script,
    task: 'prepare' | 'host',
    total: number,
    owner = 'Robin',
    index?: number,
  ) {
    if (task === 'host' && session) return;
    if (task === 'prepare' && current.purpose === 'host' && activeSession.stage === 'setup')
      remember(current);
    if (task === 'host') {
      setActiveSession({ script: s, stage: 'setup', count: total });
      setBetweenGames(false);
      remember(null);
      setSaved(saved.map((b, i) => (i === index || b.inUse ? { ...b, inUse: i === index } : b)));
    }
    const row = index !== undefined ? saved[index] : null;
    const start =
      row ??
      randomise({
        script: s,
        count: total,
        details: emptyDetails,
        picked: NO_EXTRAS,
        pins: [],
        bag: [],
      });
    edit({
      ...start,
      purpose: task,
      maker: task === 'host' ? 'Robin' : owner,
      editing: task === 'prepare' ? (index ?? null) : null,
    });
    example({ ...examples, bag: 'current' });
    setPanel(null);
    expand(false);
    if (row) warn('');
    navigate('bag');
  }
  function resume() {
    if (!session) return;
    setPanel(null);
    if (session.stage === 'day') {
      chooseDay('current');
      navigate('day');
      return;
    }
    if (setup) {
      edit(setup);
      remember(null);
    }
    example({ ...examples, bag: 'current' });
    warn('');
    navigate('bag');
  }
  function save() {
    if (preparedBagProblem(script, contents(editor))) return;
    if (purpose !== 'host') {
      const entry = editor;
      const index = editor.editing;
      setSaved(index === null ? [...saved, entry] : saved.map((s, i) => (i === index ? entry : s)));
      if (examples.bag === 'current') edit(fresh('current'));
      else simulate(fresh(examples.bag));
    }
    navigate('home');
  }
  function changeDetails(patch: Partial<Details>, drawn?: Partial<NightOneExtras>) {
    update({
      ...editor,
      details: cleanDetails(script, count, bag, { ...details, ...patch }),
      picked: {
        bluffs:
          drawn?.bluffs ??
          editor.picked.bluffs.filter((id) => (patch.bluffs ?? details.bluffs).includes(id)),
        redHerring: drawn?.redHerring ?? (patch.redHerring ? null : editor.picked.redHerring),
      },
    });
    warn('');
  }
  function toggle(id: string, delta: 1 | -1 = bag.includes(id) ? -1 : 1) {
    const { characterIds: next, pinned } = adjustCopies(bag, editor.pins, id, delta);
    update({
      ...editor,
      bag: next,
      pins: pinned,
      details: cleanDetails(script, count, next, details),
    });
    warn('');
  }
  function clear() {
    update({
      ...editor,
      pins: [],
      bag: [],
      details: { ...details, ...NO_EXTRAS, drunkBelieves: null },
      picked: NO_EXTRAS,
    });
    warn('');
  }
  function chooseDay(scene: Situations['day']) {
    const start = openingDay(scene);
    example({ ...examples, day: scene });

    setLog([]);
    highest(undefined);
    finishButcher(false);
    tick(start.seconds);
    run(false);
    elapse(start.elapsed);
    setDays([]);
    focus(null);
    reveal(
      scene === 'virgin' ||
        scene === 'busy' ||
        scene === 'poisonedSlayer' ||
        scene === 'spentSlayer' ||
        scene === 'heir' ||
        scene === 'violets' ||
        scene === 'moon' ||
        scene === 'final',
    );
    mark(true);
    top();
  }
  function chooseNight(
    scene: Situations['night'],
    toxic = false,
    who: Speaker = null,
    falseClue = false,
  ) {
    example({ ...examples, night: scene });
    changeChoice(freshChoice);
    speak(who);
    setFibbin(falseClue);
    poison(toxic);
    setWakes([]);
    const sameReading = scene === examples.night && toxic === poisoned;
    const remaining = sameReading ? nightLog : [];
    changeNight(remaining);
    rewind(
      scene === 'shabaloth'
        ? 'shabaloth'
        : scene === 'start'
          ? 'poisoner'
          : scene === 'fortune'
            ? 'fortuneteller'
            : 'empath',
    );
    pick(nightReading(scene, toxic, who, falseClue, [], null, absent, remaining).result.truth);
  }
  if (other)
    return (
      <OtherPass
        width={phone}
        hand={other}
        close={() => {
          setOther(null);
          top();
        }}
      />
    );
  if (pass) {
    const { circle, check } = nightReading(
      examples.night,
      poisoned,
      speaker,
      fibbin,
      choice.pair,
      choice.speaker,
      absent,
      nightLog,
    );
    return (
      <main
        key={pass}
        className="handoff fortune-pass"
        style={phone ? { maxWidth: phone } : undefined}
      >
        {pass === 'choose' ? (
          <PickTwo
            players={circle}
            pair={choice.pair}
            change={(pair) => changeChoice({ ...freshChoice, pair })}
            done={() => setPass('return')}
          />
        ) : pass === 'return' ? (
          <PassBack
            finish={() => {
              if (!check) {
                changeChoice(freshChoice);
                setPass('choose');
                return;
              }
              setPass(null);
              show('night');
              top();
            }}
          />
        ) : (
          <>
            <strong>{pass === 'yes' ? 'Yes' : 'No'}</strong>
            <HoldButton label="Return to Storyteller" onComplete={finishHandoff} />
          </>
        )}
      </main>
    );
  }
  if (handoff !== null)
    return (
      <main className="handoff" style={phone ? { maxWidth: phone } : undefined}>
        <span className="eyebrow">Your number</span>
        <strong>{handoff}</strong>
        <HoldButton label="Return to Storyteller" onComplete={finishHandoff} />
      </main>
    );

  const guide =
    from === 'bag'
      ? script
      : from === 'night'
        ? nightScript(examples.night)
        : from === 'day'
          ? dayScript(examples.day)
          : TROUBLE_BREWING;
  const showScreen = (tone: string) => {
    const info = () => navigate('info');
    switch (page) {
      case 'install':
        return (
          <InstallExample
            key={examples.install}
            scene={examples.install}
            site={location.origin + '/'}
          />
        );
      case 'popups':
        return <Popups width={phone} light={tone === 'light'} share={setOther} />;
      case 'info':
        return (
          <Info
            state={reference}
            change={(s, scroll = true) => {
              read(s);
              if (scroll) top();
            }}
            script={guide}
            origin={from[0]!.toUpperCase() + from.slice(1)}
            back={() => {
              show(from);
              top();
            }}
          />
        );
      case 'home':
        return (
          <Home
            host={(s) => open(s, 'host', invited.length)}
            resume={resume}
            {...{ query, search, session, added, opened, saved }}
            inspect={(id) => setOpened(toggleId(opened, id))}
            abilities={homeAbilities}
            expand={(id) => showAbilities(toggleId(homeAbilities, id))}
            add={() => append(added + 1)}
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
            key={examples.bag}
            {...{
              script,
              purpose,
              maker,
              details,
              changeDetails,
              drawn: editor.picked,
              bag,
              abilities,
              expand,
              problem,
              toggle,
              clear: () => {
                panelTheme(tone === 'light');
                setPanel({ kind: 'clear' });
              },
              count,
              save,
            }}
            random={() => update({ ...editor, ...randomise(editor) })}
            back={() => navigate('home')}
          />
        );
      case 'day':
        return (
          <Day
            key={examples.day}
            high={high}
            setHigh={(n) => {
              rememberDay({ previousHigh: high });
              highest(n);
            }}
            usedButcher={usedButcher}
            useTurn={() => {
              rememberDay({ butcher: true });
              finishButcher(true);
            }}
            elapsed={elapsed}
            table={table}
            share={setOther}
            record={record}
            width={phone}
            light={tone === 'light'}
            restore={() => record([{ type: 'FerrymanDecided', finalDay: true }])}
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
              tokens,
            }}
            info={info}
            undo={days.length ? undoDay : undefined}
            adjust={(n) => {
              const next = Math.max(0, Math.max(0, seconds) + n);
              if (next === seconds || (seconds <= 0 && n < 0)) return;
              rememberDay({ secondsAdded: next - seconds });
              tick(next);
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
              rememberDay({ running, log, discussion: seconds });
              tick(nominationSeconds);
              highest(undefined);
              finishButcher(false);
              setLog([...log, { type: 'NominationsOpened' }]);
              run(false);
              focus(null);
            }}
            back={() => navigate('home')}
          />
        );
      case 'night':
        return (
          <Night
            key={examples.night + ':' + wake + ':' + wakes.length}
            controls={{
              guide: (role) => {
                navigate('info');
                read({ ...browse, role, direct: true });
              },
              log: nightLog,
              light: tone === 'light',
              width: phone,
              targets,
              pick: selectTargets,
              share: setOther,
              record: (events) => applyNight(events, false),
              resolve: (events) => applyNight(events, true),
            }}
            choice={choice}
            changeChoice={changeChoice}
            pass={(s) => {
              top();
              setPass(s);
            }}
            scene={examples.night}
            speaker={speaker}
            speak={(s) => chooseNight(examples.night, poisoned, s)}
            fibbin={fibbin}
            changeFibbin={() => chooseNight(examples.night, poisoned, null, !fibbin)}
            {...{ answer, poisoned, info, rewind }}
            undo={
              wake === 'fortuneteller' && choice.pair.length === 2
                ? () => changeChoice(freshChoice)
                : wakes.length
                  ? undoNight
                  : undefined
            }
            pick={(n) => {
              if (n !== answer) setWakes([...wakes, { wake, answer, nightLog }]);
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
    <div
      className={page === 'players' ? 'studio player-studio' : 'studio'}
      data-tone={page !== 'players' && light && !both ? 'light' : 'dark'}
    >
      <Toolbar
        player={{ scene, select: selectScene, look: playerLook, change: changeLook, reset }}
        betweenGames={betweenGames}
        previewSession={(next) => {
          setBetweenGames(next);
          top();
        }}
        examples={examples}
        choose={(value) => {
          if (page === 'bag') {
            const selected = value as Situations['bag'];
            if (selected !== 'current') simulate(fresh(selected));
            warn('');
            expand(false);
            example({ ...examples, bag: selected });
            top();
          } else if (page === 'day') chooseDay(value as Situations['day']);
          else if (page === 'install') {
            example({ ...examples, install: value as Situations['install'] });
            top();
          } else chooseNight(value as Situations['night']);
        }}
        {...{
          page,
          navigate,
          desktop,
          phone,
          both,
          light,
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
          changeNight([]);
          selectTargets([]);
          changeChoice(freshChoice);
          pick(nightReading(examples.night, poisoned, speaker, fibbin).result.truth);
          skip(!absent);
        }}
        poison={() =>
          chooseNight(examples.night === 'fortune' ? 'current' : examples.night, !poisoned)
        }
      />
      {page === 'players' ? (
        <Suspense fallback={<main>Loading player screens…</main>}>
          <PlayerGallery
            revision={revision}
            scene={scene}
            look={playerLook}
            phone={phone}
            next={() => selectScene(sceneIds[(sceneIds.indexOf(scene) + 1) % sceneIds.length]!)}
          />
        </Suspense>
      ) : (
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
              key={both ? tone : 'single'}
              className="canvas"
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
              setActiveSession(sampleSession);
              setBetweenGames(true);
              setSaved(saved.map((b) => (b.inUse ? { ...b, inUse: false } : b)));
              remember(null);
              if (current.purpose === 'host') edit(fresh('current'));
            }}
          >
            {' '}
            {session.stage === 'day' ? 'End game' : 'Cancel setup'}
          </button>
        </Panel>
      )}
      {(panel?.kind === 'prepare' || panel?.kind === 'host') && (
        <Library
          script={panel.script}
          sizes={panel.sizes}
          host={panel.kind === 'host'}
          saved={saved}
          count={invited.length}
          coming={invited}
          width={phone}
          light={panelLight}
          close={() => setPanel(null)}
          create={(n, owner) =>
            open(panel.script, panel.kind === 'host' ? 'host' : 'prepare', n, owner)
          }
          reopen={(i) =>
            open(
              panel.script,
              panel.kind === 'host' ? 'host' : 'prepare',
              saved[i]!.count,
              saved[i]!.maker,
              i,
            )
          }
        />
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
          <SeatInfo table={table} index={person} privateView={privateView} record={record} />
        </Panel>
      )}
    </div>
  );
}
