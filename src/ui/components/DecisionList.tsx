import type { Answers, Decision } from '../../engine/resolution/decisions';

/**
 * Storyteller's-choice questions (★), one after another. Nothing is pre-selected: the app lists
 * what the rules allow and the Storyteller picks.
 */
export function DecisionList({
  decisions,
  answers,
  onAnswer,
}: {
  decisions: readonly Decision[];
  answers: Answers;
  onAnswer: (id: string, value: string) => void;
}) {
  return (
    <>
      {decisions.map((d) => (
        <section
          key={d.id}
          className="card"
          style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
        >
          <strong>{d.question}</strong>
          <div className="list">
            {d.options.map((o) => (
              <button
                key={o.value}
                className={`list-button${answers[d.id] === o.value ? ' selected' : ''}`}
                aria-pressed={answers[d.id] === o.value}
                onClick={() => onAnswer(d.id, o.value)}
              >
                {o.label}
              </button>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
