import { useRedesign } from '../../redesign';
import type { Answer } from '../../../engine/night/behaviour';
import { RichText } from '../../components/RichText';

interface Props<T extends number | boolean> {
  answer: Answer<T>;
  registered?: boolean;
  /** Every value that could be given (e.g. 0–2 for the Empath, yes/no for the Fortune Teller). */
  values: readonly T[];
  value: T | null;
  onChange: (value: T) => void;
  format: (value: T) => string;
}

/**
 * Lets the Storyteller pick what to tell a player. For a sober, healthy player the true answer
 * is marked (and any Spy/Recluse alternatives explained). When the truth isn't required (drunk,
 * poisoned) or isn't allowed (the Vortox), the truth is shown for reference, answers the rules
 * forbid are greyed out, and a few believable answers are marked as suggestions. Nothing is
 * ever picked for the Storyteller.
 */
export function AnswerPicker<T extends number | boolean>({
  answer,
  registered,
  values,
  value,
  onChange,
  format,
}: Props<T>) {
  const modern = useRedesign();
  const avoid = answer.avoid ?? [];
  // Under the Vortox every value might be the truth's only alternative: make room for one more.
  const shown =
    typeof values[0] === 'number' && avoid.length > 0 && values.every((v) => avoid.includes(v))
      ? ([...values, ((values[values.length - 1] as number) + 1) as T] as T[])
      : values;
  const legal = new Set<T>(
    answer.truth === null
      ? shown.filter((v) => !avoid.includes(v))
      : [answer.truth, ...answer.options.map((o) => o.value)],
  );
  const reasonFor = (v: T) => answer.options.find((o) => o.value === v)?.reason;
  const suggested = (v: T) => answer.suggestions?.some((s) => s.value === v) ?? false;

  return (
    <div
      className="night-answer"
      style={{ display: 'flex', flexDirection: 'column', gap: modern ? 16 : 10 }}
    >
      <div className="section-title" style={{ margin: 0 }}>
        {modern ? (
          <>
            {typeof values[0] === 'number' ? 'Give a number' : 'Give an answer'}{' '}
            <strong>
              {answer.truth !== null && answer.options.length === 0
                ? 'Required · ' + format(answer.truth)
                : avoid.length
                  ? 'Must be false'
                  : 'Your choice'}
            </strong>
          </>
        ) : (
          'What to tell them'
        )}
      </div>
      <div className="chip-row">
        {shown.map((v) => {
          const forbidden = avoid.includes(v);
          return (
            <button
              key={String(v)}
              className={`chip${value === v ? ' selected' : ''}${suggested(v) ? ' suggested' : ''}`}
              aria-description={
                modern && answer.truth !== null && !legal.has(v) ? 'Manual override' : undefined
              }
              data-alternative={!legal.has(v)}
              aria-pressed={value === v}
              disabled={forbidden}
              onClick={() => onChange(v)}
              style={{ minWidth: 64, fontSize: modern ? '1.5rem' : '1.1rem' }}
            >
              {format(v)}
              {!modern && answer.truth === v && ' ✓'}
            </button>
          );
        })}
      </div>
      {answer.truth === null ? (
        <>
          {answer.note && <p className="notice warning">{answer.note}</p>}
          {answer.reference !== undefined && answer.reference !== null && (
            <ReferenceNote text={format(answer.reference)} forbidden={avoid.length > 0} />
          )}
          {(answer.suggestions?.length ?? 0) > 0 && (
            <p className="notice info">
              Suggested (dashed): {answer.suggestions!.map((s) => format(s.value)).join(', ')}. Tap
              one, or anything else allowed.
            </p>
          )}
          {!answer.note && answer.reference === undefined && (
            <p className="notice warning">No suggestion: it's your call.</p>
          )}
        </>
      ) : (
        <>
          <p hidden={modern && !registered && answer.options.length === 0} className="notice ok">
            {registered ? 'With Revolutionary' : 'True answer'}: {format(answer.truth)}
          </p>
          {answer.options.map((o) => (
            <p key={String(o.value)} className="notice warning">
              Your call: <RichText text={o.reason.charAt(0).toLowerCase() + o.reason.slice(1)} />,
              the answer is {format(o.value)} instead.
            </p>
          ))}
        </>
      )}
      {value !== null && !legal.has(value) && answer.truth !== null && (
        <p className={modern ? 'override' : 'notice warning'} role="status">
          {modern
            ? 'Manual override. The usual answer is ' + format(answer.truth) + '.'
            : format(value) + " isn't true for a sober, healthy player. Are you sure?"}
        </p>
      )}
      {value !== null && reasonFor(value) && (
        <p className="notice info">
          Giving {format(value)}: <RichText text={reasonFor(value)!} />.
        </p>
      )}
    </div>
  );
}

/**
 * The true answer when it isn't the answer to give (drunk, poisoned, or the Vortox): good to
 * know, but not a suggestion.
 */
export function ReferenceNote({ text, forbidden = false }: { text: string; forbidden?: boolean }) {
  return (
    <p className="notice reference">
      {forbidden ? (
        <>
          The true answer is <strong>{text}</strong>: you can't give it (it must be false).
        </>
      ) : (
        <>
          For reference, the usual answer is <strong>{text}</strong>.
        </>
      )}
    </p>
  );
}
