import { BluffVisit, SavantClues } from './SavantClues';
import { useRedesign } from '../../redesign';
import { HoldButton } from '../../components/HoldButton';
import {
  daySpeaker,
  knavesPair,
  speakerRecord,
  type Knave,
} from '../../../engine/characters/storyteller/knaves';
import { KnavesChoice } from '../game/Knaves';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  nextSavantIdea,
  SAVANT_ROOM_IDEAS,
  SAVANT_STRENGTHS,
  SAVANT_TIPS,
  SAVANT_TOPICS,
  savantIdeas,
  savantRule,
  savantStrengthFor,
  seededRandom,
  type SavantIdea,
  type SavantRule,
  type SavantStrength,
  type SavantTopic,
} from '../../../engine/day/savant';
import type { PlayerState } from '../../../engine/model/state';
import type { PlayerId } from '../../../engine/model/types';
import { impairment } from '../../../engine/selectors/status';
import { characterSummary, seatedPlayers } from '../../../engine/selectors/players';
import { useGame } from '../../useGame';
import { PlayerMode } from '../night/PlayerMode';
import { isRealUser } from './dayAbilities';
import { newId } from '../../../app/ids';
import { FibbinReminder } from '../game/FibbinReminder';
import { canUseFibbin, spendFibbin } from '../../../engine/characters/storyteller/fibbin';

/** One of the two things to tell them. */
interface Slot {
  truth: boolean;
  text: string;
  /** What kind of statement it is, so the other one isn't the same kind. Null if hand-written. */
  key: string | null;
  /** Written or changed by hand: the app can't check it. */
  own: boolean;
  /** Where its random ideas have got to. */
  seed: number;
}

const startingTruths = (rule: SavantRule): [boolean, boolean] =>
  rule === 'both-false' ? [false, false] : [true, false];

const mark = (truth: boolean | null) => (truth === null ? '•' : truth ? '✓' : '✗');

/**
 * The Savant's visit. Two statements are ready straight away, 1 true and 1 false, checked against
 * the grimoire. Don't like one? Get another, or write your own; everything the app can say and
 * the tips are one step further in, out of the way. Then read them out, or hand the phone over to
 * show them: either way is fine, so neither button stands out.
 */
interface VisitProps {
  savant: PlayerState;
  onClose: () => void;
  /** Hand the phone over, showing them these. */
  onShow: (statements: string[]) => void;
}

export function SavantSheet(props: VisitProps) {
  const modern = useRedesign();
  const { state } = useGame();
  if (modern && !isRealUser(state, 'savant', props.savant.id))
    return (
      <BluffVisit
        person={props.savant.name}
        names={seatedPlayers(state).map((p) => p.name)}
        close={props.onClose}
        show={props.onShow}
      />
    );
  return <VisitEditor {...props} modern={modern} />;
}

function VisitEditor({ savant, onClose, onShow, modern }: VisitProps & { modern: boolean }) {
  const { state, dispatch } = useGame();
  const [advanced, setAdvanced] = useState(false);
  const [replacing, replace] = useState(false);
  const day = state.phase.kind === 'day' ? state.phase.day : 0;
  const real = isRealUser(state, 'savant', savant.id);
  const ordinaryRule = real ? savantRule(state, savant.id) : 'one-of-each';
  const visits = state.savantVisits.filter((v) => v.savantId === savant.id);
  const today = visits.find((v) => v.day === day);
  const [speaker, setSpeaker] = useState<Knave | null>(null);
  const knaves = real && knavesPair(state);
  const instruction = daySpeaker(state, savant, speaker);
  const lie = instruction?.rule === 'lie';
  const offerFibbin =
    real && !today && (!knaves || instruction?.rule === 'truth') && canUseFibbin(state, savant);
  const [selected, setSelected] = useState(false);
  const fibbin = offerFibbin && selected;
  const rule = fibbin || lie ? 'any' : ordinaryRule;
  const told = visits.flatMap((v) => v.statements.map((s) => s.text));
  const recommended = savantStrengthFor(day);
  const [strength, setStrength] = useState<SavantStrength>(recommended);
  const deal = (slot: Slot, others: ReadonlyArray<Slot>, level = strength): Slot => {
    const { idea, seed } = nextSavantIdea(
      state,
      savant.id,
      {
        truth: slot.truth,
        strength: level,
        notKeys: [slot.key, ...others.map((o) => o.key)],
        notTexts: [...told, slot.text, ...others.map((o) => o.text)],
      },
      slot.seed,
    );
    return { ...slot, seed, text: idea?.text ?? '', key: idea?.key ?? null, own: false };
  };
  const [slots, setSlots] = useState<[Slot, Slot]>(() => {
    const [a, b] = startingTruths(rule);
    const blank = (truth: boolean): Slot => ({
      truth,
      text: '',
      key: null,
      own: false,
      seed: Math.floor(Math.random() * 100000),
    });
    const first = deal(blank(a), []);
    return [first, deal(blank(b), [first])];
  });
  /** Which statement is on top: changes each visit, so reading top to bottom gives nothing away. */
  const [order] = useState<[0 | 1, 0 | 1]>(() => (Math.random() < 0.5 ? [0, 1] : [1, 0]));
  const [editing, setEditing] = useState<0 | 1 | null>(null);
  const [view, setView] = useState<'main' | 'ideas' | 'tips'>('main');
  const [placeNext, setPlaceNext] = useState<0 | 1>(0);
  const top = useRef<HTMLDivElement>(null);
  // Each view starts from the top of the pop-up.
  useEffect(() => {
    top.current?.closest('.sheet')?.scrollTo({ top: 0 });
  }, [view, advanced]);

  const change = (index: 0 | 1, slot: Slot) =>
    setSlots(index === 0 ? [slot, slots[1]] : [slots[0], slot]);
  const other = (index: 0 | 1) => slots[index === 0 ? 1 : 0];
  /** Two new statements. Anything written by hand stays. */
  const redeal = (level: SavantStrength) => {
    setEditing(null);
    const [a, b] = slots;
    const first = a.own ? a : deal(a, b.own ? [b] : [], level);
    setSlots([first, b.own ? b : deal(b, [first], level)]);
  };
  const changeStrength = (next: SavantStrength) => {
    if (next === strength) return;
    setStrength(next);
    redeal(next);
  };
  /** Puts a statement in its place: true with true, false with false. */
  const place = (text: string, truth: boolean, key: string | null, own: boolean) => {
    let index: 0 | 1;
    if (rule === 'one-of-each') index = truth ? 0 : 1;
    else {
      index = placeNext;
      setPlaceNext(placeNext === 0 ? 1 : 0);
    }
    change(index, { ...slots[index], truth, text, key, own });
    setEditing(own ? index : null);
    setView('main');
  };
  const statements = slots.map((s) => s.text.trim());
  const ready =
    (!knaves || !!instruction) &&
    statements.every((s) => s.length > 0) &&
    (!(fibbin || lie) || slots[0].truth === slots[1].truth);
  const restorePair = () => {
    if (ordinaryRule !== 'one-of-each') return;
    const [a, b] = slots;
    if (a.truth === b.truth)
      change(a.truth ? 1 : 0, deal({ ...(a.truth ? b : a), truth: !a.truth }, [a.truth ? a : b]));
    else if (!a.truth) setSlots([b, a]);
  };
  const record = () => {
    if (real) {
      dispatch(
        ...speakerRecord(savant.id, speaker, instruction),
        ...(fibbin ? spendFibbin(state, savant, newId) : []),
        {
          type: 'SavantTold',
          savantId: savant.id,
          statements,
          truths: slots.map((s) => s.truth),
        },
      );
    }
  };

  const tell = () => {
    record();
    onClose();
  };
  const handOver = () => {
    record();
    onShow(Math.random() < 0.5 ? statements : [...statements].reverse());
  };
  if (modern && today && !replacing)
    return (
      <>
        <strong>Already told {savant.name} today</strong>
        {today.statements.map((line, i) => (
          <p key={i}>
            {mark(line.truth)} {line.text}
          </p>
        ))}
        <button onClick={() => replace(true)}>Replace today’s clues</button>
      </>
    );
  if (view !== 'main') {
    return (
      <div ref={top} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="row">
          <button className="icon-button" onClick={() => setView('main')} aria-label="Back">
            ‹
          </button>
          <strong className="grow">
            {view === 'ideas' ? 'All the ideas: tap one to use it' : 'What makes a good one?'}
          </strong>
        </div>
        {view === 'tips' ? (
          <ul className="savant-tips">
            {SAVANT_TIPS.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        ) : (
          <IdeaBrowser
            savant={savant}
            rule={rule}
            told={told}
            current={statements}
            onPick={(idea) => place(idea.text, idea.truth, idea.key, false)}
            onPickRoom={(text, truth) => place(text, truth, null, true)}
          />
        )}
      </div>
    );
  }

  const guidance = (
    <>
      {!real && (
        <p className="notice warning">
          Bluff: {savant.name}{' '}
          {savant.alive
            ? `is really the ${characterSummary(savant)}, not the Savant`
            : 'is dead, so they have no ability to use'}
          . This is just so you look busy: nothing is recorded.
        </p>
      )}
      {knaves && (
        <KnavesChoice
          player={savant.name}
          speaker={speaker}
          instruction={instruction}
          fibbin={fibbin}
          onPick={(key) => {
            if (key === speaker) return;
            setSpeaker(key);
            setSelected(false);
            restorePair();
          }}
        />
      )}
      {lie && (
        <div className="notice warning">
          Give two truths or two lies. Switch one statement to match the other.
        </div>
      )}
      {offerFibbin && (
        <FibbinReminder
          selected={fibbin}
          hint="Make both statements true or both false. Giving them spends the Fibbin."
          onChange={(next) => {
            setSelected(next);
            if (!next) restorePair();
          }}
        />
      )}
      {real && !fibbin && !lie && rule !== 'one-of-each' && (
        <p className="notice warning">
          {rule === 'both-false'
            ? 'The Vortox is in play: tell them 2 false things.'
            : `${(impairment(state, savant.id) ?? "they're impaired").replace("they're", "They're")}: any 2 statements, true or false. You can switch either statement.`}
        </p>
      )}
      {today && real && (
        <p className="notice warning">
          They already visited today, and only get 1 visit a day. Telling them again replaces it.
        </p>
      )}
    </>
  );
  if (modern && !advanced)
    return (
      <div ref={top} className="savant-clues">
        {guidance}

        <SavantClues
          person={savant.name}
          lines={order.map((i) => slots[i])}
          next={(position) => {
            const i = order[position];
            change(i, deal(slots[i], [other(i)]));
          }}
          flip={
            rule === 'any'
              ? (position) => {
                  const i = order[position];
                  change(i, deal({ ...slots[i], truth: !slots[i].truth }, [other(i)]));
                }
              : undefined
          }
          finish={ready ? tell : undefined}
        >
          {rule === 'one-of-each' && (
            <p>Tap either clue to change just that one. Say them in either order.</p>
          )}
        </SavantClues>
        {!statements.every(Boolean) && <p>Open more options to write your own clue.</p>}
        <div className="savant-more">
          <button className="link-button" onClick={() => setAdvanced(true)}>
            More options
          </button>
          <button disabled={!ready} className="link-button" onClick={handOver}>
            Show {savant.name}
          </button>
        </div>
      </div>
    );
  return (
    <div ref={top} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {!modern && (
        <div className="row">
          <strong className="grow">{savant.name} visits (Savant)</strong>
          <button className="icon-button" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
      )}
      {guidance}

      {modern && (
        <button className="link-button" onClick={() => setAdvanced(false)}>
          Back to clues
        </button>
      )}
      {order.map((index) => {
        const slot = slots[index];
        return (
          <section key={index} className={`savant-slot ${slot.truth ? 'is-true' : 'is-false'}`}>
            <div className="savant-slot-head">
              {rule === 'any' ? (
                <button
                  className="chip"
                  aria-label={`Marked ${slot.truth ? 'true' : 'false'}: tap to switch`}
                  onClick={() =>
                    change(index, deal({ ...slot, truth: !slot.truth }, [other(index)]))
                  }
                >
                  {slot.truth ? '✓ True' : '✗ False'}
                </button>
              ) : (
                <span className="savant-mark">{slot.truth ? '✓ True' : '✗ False'}</span>
              )}
              <span className="grow" />
              <button
                className="icon-button"
                aria-label="Write it yourself"
                aria-pressed={editing === index}
                onClick={() => setEditing(editing === index ? null : index)}
              >
                ✎
              </button>
              <button
                className="icon-button"
                aria-label="Another idea"
                onClick={() => {
                  setEditing(null);
                  change(index, deal(slot, [other(index)]));
                }}
              >
                ↻
              </button>
            </div>
            {editing === index ? (
              <textarea
                className="savant-edit"
                rows={3}
                value={slot.text}
                placeholder={`Write something ${slot.truth ? 'true' : 'false'}`}
                aria-label="Statement"
                autoFocus
                onChange={(e) =>
                  change(index, { ...slot, text: e.target.value, key: null, own: true })
                }
              />
            ) : (
              <p className="savant-text">{slot.text || 'No more ideas here: write your own.'}</p>
            )}
            {slot.own && (
              <span className="action-hint">
                Your wording: make sure it’s {slot.truth ? 'true' : 'false'}.
              </span>
            )}
          </section>
        );
      })}

      <div className="row">
        <span className="section-title grow" style={{ margin: 0 }}>
          How strong?
        </span>
        <button className="chip" onClick={() => redeal(strength)}>
          ↻ New statements
        </button>
      </div>
      <div className="segmented three" role="group" aria-label="How strong">
        {SAVANT_STRENGTHS.map((s) => (
          <button key={s.id} aria-pressed={strength === s.id} onClick={() => changeStrength(s.id)}>
            {s.label}
            {s.id === recommended && <span className="recommended-pill">Recommended</span>}
          </button>
        ))}
      </div>
      <span className="muted" style={{ fontSize: '0.85rem' }}>
        {SAVANT_STRENGTHS.find((s) => s.id === strength)?.meaning}
      </span>

      <div className="row savant-actions">
        {modern && ready ? (
          <HoldButton
            className="grow"
            label={'Told ' + savant.name + ' in person'}
            onComplete={tell}
          />
        ) : (
          <button
            className="grow primary"
            disabled={!ready}
            style={{ opacity: ready ? 1 : 0.5 }}
            onClick={tell}
          >
            I told them
          </button>
        )}
        <button
          className="grow primary"
          disabled={!ready}
          style={{ opacity: ready ? 1 : 0.5 }}
          onClick={handOver}
        >
          Show {savant.name}
        </button>
      </div>

      <div className="savant-more">
        <button className="link-button" onClick={() => setView('ideas')}>
          All the ideas
        </button>
        <button className="link-button" onClick={() => setView('tips')}>
          What makes a good one?
        </button>
      </div>

      {visits.length > 0 && (
        <div className="savant-told-list">
          <div className="section-title" style={{ margin: 0 }}>
            Told so far
          </div>
          {visits.map((v) => (
            <div key={v.day}>
              <strong>Day {v.day}</strong>
              {v.statements.map((s) => (
                <div key={s.text} className="savant-told-line">
                  {mark(s.truth)} {s.text}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Everything the app can say today, one topic at a time, and what it can say about one player.
 * Tapping a statement puts it in the true or false place above.
 */
function IdeaBrowser({
  savant,
  rule,
  told,
  current,
  onPick,
  onPickRoom,
}: {
  savant: PlayerState;
  rule: SavantRule;
  told: readonly string[];
  current: readonly string[];
  onPick: (idea: SavantIdea) => void;
  onPickRoom: (text: string, truth: boolean) => void;
}) {
  const { state } = useGame();
  const [topic, setTopic] = useState<SavantTopic | 'room'>('characters');
  const [about, setAbout] = useState<PlayerId | null>(null);
  const [round, setRound] = useState(1);
  const ideas = useMemo(() => {
    // Two goes at it, so a topic shows more than one set of names.
    const seen = new Map<string, SavantIdea>();
    for (let i = 0; i < 2; i++) {
      for (const idea of savantIdeas(state, savant.id, {
        random: seededRandom(round * 104729 + i),
        ...(about && { focus: about }),
      })) {
        seen.set(idea.text, idea);
      }
    }
    return [...seen.values()];
  }, [state, savant.id, round, about]);
  const allowed = ideas.filter(
    (i) => !told.includes(i.text) && (rule !== 'both-false' || !i.truth),
  );
  const list = allowed
    .filter((i) => i.topic === topic)
    .sort((a, b) => Number(b.truth) - Number(a.truth));
  const people = state.seating
    .map((id) => state.players[id]!)
    .filter((p) => p.id !== savant.id && p.characterId);

  return (
    <div className="savant-browser">
      <div className="chip-row">
        {SAVANT_TOPICS.map((t) => (
          <button
            key={t.id}
            className={`chip${topic === t.id ? ' selected' : ''}`}
            aria-pressed={topic === t.id}
            onClick={() => setTopic(t.id)}
          >
            {t.label}
          </button>
        ))}
        <button
          className={`chip${topic === 'room' ? ' selected' : ''}`}
          aria-pressed={topic === 'room'}
          onClick={() => setTopic('room')}
        >
          In the room
        </button>
      </div>
      {topic === 'room' ? (
        <>
          <span className="muted" style={{ fontSize: '0.85rem' }}>
            Only you can judge these: change the words to fit your table, and say if it’s true.
          </span>
          <div className="list">
            {SAVANT_ROOM_IDEAS.map((text) => (
              <div key={text} className="savant-room-idea">
                <span className="grow">{text}</span>
                {rule !== 'both-false' && (
                  <button className="chip" onClick={() => onPickRoom(text, true)}>
                    ✓ True
                  </button>
                )}
                <button className="chip" onClick={() => onPickRoom(text, false)}>
                  ✗ False
                </button>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <label className="savant-about">
            <span className="muted">About</span>
            <select
              value={about ?? ''}
              onChange={(e) => setAbout(e.target.value === '' ? null : e.target.value)}
            >
              <option value="">Anyone</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({characterSummary(p)})
                </option>
              ))}
            </select>
          </label>
          {list.length === 0 && (
            <p className="muted" style={{ margin: 0 }}>
              Nothing here today{about ? ' about them' : ''}.
            </p>
          )}
          <div className="list">
            {list.map((idea) => (
              <button
                key={idea.text}
                className={`list-button savant-idea ${idea.truth ? 'is-true' : 'is-false'}${current.includes(idea.text) ? ' selected' : ''}`}
                aria-pressed={current.includes(idea.text)}
                onClick={() => onPick(idea)}
              >
                <span className="savant-idea-mark">{mark(idea.truth)}</span>
                <span className="grow">{idea.text}</span>
              </button>
            ))}
          </div>
          <button onClick={() => setRound((r) => r + 1)}>Different names and numbers</button>
        </>
      )}
    </div>
  );
}

/** What the Savant reads for themself. No marks, and in no particular order. */
export function SavantCard({
  statements,
  onDone,
}: {
  statements: readonly string[];
  onDone: () => void;
}) {
  return (
    <PlayerMode message="Your two statements" onStorytellerUnlock={onDone}>
      {statements.map((text) => (
        <p key={text} className="savant-shown">
          {text}
        </p>
      ))}
    </PlayerMode>
  );
}
