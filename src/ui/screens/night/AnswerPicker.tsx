import type { Answer } from '../../../engine/night/behaviour';

interface Props<T extends number | boolean> {
  answer: Answer<T>;
  /**
   * For a drunk or poisoned player: what a sober one would be told. Shown for reference only,
   * never marked or pre-selected.
   */
  reference?: T | null;
  /** Every value that could be given (e.g. 0–2 for the Empath, yes/no for the Fortune Teller). */
  values: readonly T[];
  value: T | null;
  onChange: (value: T) => void;
  format: (value: T) => string;
}

/**
 * Lets the Storyteller pick what to tell a player. For a sober, healthy player the true answer
 * is marked (and any Spy/Recluse alternatives explained); anything else gets a warning. For a
 * drunk or poisoned player nothing is suggested: it's the Storyteller's call.
 */
export function AnswerPicker<T extends number | boolean>({
  answer,
  reference = null,
  values,
  value,
  onChange,
  format,
}: Props<T>) {
  const legal = new Set<T>(
    answer.truth === null ? values : [answer.truth, ...answer.options.map((o) => o.value)],
  );
  const reasonFor = (v: T) => answer.options.find((o) => o.value === v)?.reason;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="section-title" style={{ margin: 0 }}>
        What to tell them
      </div>
      <div className="chip-row">
        {values.map((v) => (
          <button
            key={String(v)}
            className={`chip${value === v ? ' selected' : ''}`}
            aria-pressed={value === v}
            onClick={() => onChange(v)}
            style={{ minWidth: 64, fontSize: '1.1rem' }}
          >
            {format(v)}
            {answer.truth === v && ' ✓'}
          </button>
        ))}
      </div>
      {answer.truth === null ? (
        <>
          <p className="notice warning">No suggestion: they're drunk or poisoned. Your call.</p>
          {reference !== null && <ReferenceNote text={format(reference)} />}
        </>
      ) : (
        <>
          <p className="notice ok">True answer: {format(answer.truth)}</p>
          {answer.options.map((o) => (
            <p key={String(o.value)} className="notice info">
              Also allowed: {format(o.value)}. {o.reason}.
            </p>
          ))}
        </>
      )}
      {value !== null && !legal.has(value) && (
        <p className="notice warning">
          {format(value)} isn't true for a sober, healthy player. Are you sure?
        </p>
      )}
      {value !== null && reasonFor(value) && (
        <p className="notice info">
          Giving {format(value)}: {reasonFor(value)}.
        </p>
      )}
    </div>
  );
}

/** The true answer for a drunk or poisoned player: good to know, but not a suggestion. */
export function ReferenceNote({ text }: { text: string }) {
  return (
    <p className="notice reference">
      For reference only: if they were sober, the true answer would be <strong>{text}</strong>. They
      aren't, so tell them whatever you like.
    </p>
  );
}
