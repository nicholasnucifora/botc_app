import { Fragment, type ReactNode } from 'react';
import type { GameState } from '../../../engine/model/state';
import { dayIsOver } from '../../../engine/day/actions';
import { applyEvent } from '../../../engine/reducer';
import type { Proposal } from '../../../engine/resolution/decisions';
import { allAnswered, type Answers } from '../../../engine/resolution/decisions';
import type { ActionStart } from './dayActions';

// Decoration only. Unrecognised explanations and instructions stay neutral.
const outcomes = [
  [
    'survives',
    /^(?:nothing happens|nobody is executed|no one dies|nobody dies|(?:is |was )?not executed|does(?:n['’]t| not) die|cannot die|stays alive|survives?|is safe|is protected)\b/i,
  ],
  [
    'caution',
    /^(?:(?:The (?:Virgin|Judge)['’]s |The )?ability is (?:used up|spent)|call is spent|loses? (?:the|their) (?:ability|vote)|is marked|no longer has (?:a vote|an ability))\b/i,
  ],
  [
    'loss',
    /^(?:is (?:executed|exiled)(?: and dies| immediately)?|dies|is killed|has left|leaves|they leave|is dead)\b/i,
  ],
] as const;
function Outcome({ text, render }: { text: string; render: (s: string) => ReactNode }) {
  // Start only at a word boundary. A negative clause such as "nobody dies"
  // must be consumed before we can encounter the word "dies" alone.
  const pieces = [];
  let start = 0;
  for (const match of text.matchAll(/\b[a-z]+/gi)) {
    const i = match.index;
    if (i < start) continue;
    const rest = text.slice(i);
    for (const [tone, pattern] of outcomes) {
      const phrase = pattern.exec(rest)?.[0];
      if (!phrase) continue;
      const end = i + phrase.length;
      const punctuated = end + Number(text[end] === '.');
      pieces.push(
        <Fragment key={'words' + i}>{render(text.slice(start, i))}</Fragment>,
        <strong key={i} className={'outcome ' + tone}>
          {text.slice(i, punctuated)}
        </strong>,
      );
      start = punctuated;
      break;
    }
  }
  return (
    <>
      {pieces}
      {render(text.slice(start))}
    </>
  );
}

export function Ruling({
  state,
  start,
  proposal,
  answers,
  render = (s) => s,
}: {
  state: GameState;
  start: ActionStart;
  proposal: Proposal;
  answers: Answers;
  render?: (s: string) => ReactNode;
}) {
  const lines = proposal.lines.flatMap(({ text }) => {
    if (start.kind === 'slayer') {
      if (text === "The Slayer's shot is used up.") return [];
      return [text.replace(/ They['’]re told tonight\.$/, '')];
    }
    if (start.kind === 'virgin') {
      if (text === "The Virgin's ability is used up. Carry on with the vote as normal.")
        return ['Carry on with the vote as normal.'];
      if (text.endsWith(': nothing happens.'))
        return [text.slice(0, -': nothing happens.'.length) + '.', 'Nothing happens.'];
      if (proposal.lines.some((line) => /is executed (?:and dies|but doesn't die)/.test(line.text)))
        return [text.replace(/\. [^.]+ is executed immediately\.$/, '.')];
    }
    return [text];
  });
  const ready = !proposal.blocked && allAnswered(proposal.decisions, answers);
  const end =
    ready &&
    !proposal.win &&
    proposal.events.some((e) => e.type === 'Executed') &&
    dayIsOver(proposal.events.reduce(applyEvent, state));
  return (
    <>
      {lines.map((text, i) => (
        <p key={i}>
          <Outcome text={text} render={render} />
        </p>
      ))}
      {end && <p className="ruling-next">Go to night.</p>}
      {ready && proposal.win && (
        <p>
          <strong className={'outcome ' + proposal.win.winner}>
            {proposal.win.winner === 'good' ? 'Good' : 'Evil'} wins
          </strong>{' '}
          · {render(proposal.win.reason)}
        </p>
      )}
    </>
  );
}
