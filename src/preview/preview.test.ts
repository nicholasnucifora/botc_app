import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect } from 'vitest';
import { Day, Night } from './Screens';
import { getCharacter, NIGHT_SHEET } from '../data/characters';
import { players } from './sample';

const ignore = () => undefined;
function day(privateView: boolean, nominations: boolean) {
  return renderToStaticMarkup(
    createElement(Day, {
      privateView,
      nominations,
      person: 0,
      seconds: 272,
      running: false,
      adjust: ignore,
      pause: ignore,
      hide: ignore,
      switchStage: ignore,
      back: ignore,
      focus: ignore,
    }),
  );
}

it('keeps roles, private notes and character art off the public timer even with a seat selected', () => {
  for (const nominations of [true, false]) {
    const hidden = day(false, nominations);
    expect(hidden).toContain('Maya');
    expect(hidden).not.toContain('Things to watch');
    expect(hidden).not.toContain('characters/');
    for (const p of players) expect(hidden).not.toContain(getCharacter(p.role).name);
    const revealed = day(true, nominations);
    expect(revealed).toContain('Things to watch');
    expect(revealed).toContain('Empath');
  }
});

it('presents the fictional night in official order with the answer chosen for the demonstration', () => {
  const night = renderToStaticMarkup(
    createElement(Night, { answer: 2, pick: ignore, share: ignore, back: ignore }),
  );
  const names = players
    .filter((p) => p.woken)
    .sort((a, b) => NIGHT_SHEET.otherNight.indexOf(a.role) - NIGHT_SHEET.otherNight.indexOf(b.role))
    .map((p) => p.name);
  const order = night.slice(night.indexOf('<ol'));
  const positions = names.map((n) => order.indexOf(n));
  expect(positions.every((i) => i >= 0)).toBe(true);
  expect(positions).toEqual([...positions].sort((a, b) => a - b));
  expect(night).toContain('Show Maya 2');
});
