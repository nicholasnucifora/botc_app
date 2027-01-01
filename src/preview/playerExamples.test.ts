import { apply } from '../engine/testing/builders';
import { remindersFor } from '../ui/components/grimoireSeat';
import { splitMarks } from '../ui/components/reminderLayout';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { DesignOverride } from '../ui/redesign';
import { RosterOverride } from '../app/friends';
import { PlayerExample } from './PlayerExample';
import { playerExample, sceneIds, type PlayerScene } from './playerExamples';

function render(scene: PlayerScene, modern: boolean) {
  const env = { ...playerExample(scene), set: () => {}, complete: () => {} };
  return renderToStaticMarkup(
    h(
      DesignOverride.Provider,
      { value: modern },
      h(RosterOverride.Provider, { value: [] }, h(PlayerExample, { env })),
    ),
  );
}
describe('Player screen samples', () => {
  it.each(sceneIds)('renders %s in both designs without the toolbar', (scene) => {
    for (const modern of [true, false]) {
      const html = render(scene, modern);
      expect(html).toContain('player-mode');
      expect(html.includes('design-player')).toBe(modern);
      expect(html).not.toMatch(/New design|Undo|Back to game/);
    }
  });
  it('groups the question with the player and keeps the role choices and pass action', () => {
    const html = render('philosopher', true);
    expect(html).toMatch(
      /player-heading.*Maya.*You are the Philosopher.*Choose a good character.*Mathematician.*Not tonight/,
    );
    expect(html).not.toContain('Evil Twin');
  });
  it('keeps the Dreamer pick and the matching two-token answer next to their prompts', () => {
    const pick = render('dreamerPick', true);
    expect(pick).toMatch(/player-heading.*Leo.*You chose.*player-body.*Owen.*Change/);
    expect(pick).not.toMatch(/Juggler|Pit-Hag/);
    expect(render('dreamer', true)).toMatch(
      /player-heading.*Leo.*Owen is one of these.*player-body.*Juggler.*Pit-Hag/,
    );
  });
  it('shows the first night poison and shot with no duplicate list or premature protection', () => {
    const html = render('spy', true);
    expect(html).toMatch(/Shot ready/);
    expect(html).toMatch(/Poisoned/);
    expect(html).toContain('Red herring');
    expect(html).not.toMatch(/Seat reminders|Safe \(Monk\)|Leo’s pair \(Librarian\)/);
    expect(html).toContain('Tap a seat for details');
  });
  it('shows four sources around the poison ribbon and follows the actual expiry of each effect', () => {
    const { state } = playerExample('spyStack');
    const marks = (s: typeof state) => remindersFor(s.players.maya!, s);
    const { ribbon, tokens } = splitMarks(marks(state));
    expect(ribbon?.label).toBe('Poisoned');
    expect(tokens.map((m) => m.characterId)).toEqual([
      'monk',
      'fortuneteller',
      'washerwoman',
      'librarian',
    ]);
    const dawn = apply(state, { type: 'DawnReached', night: 2 });
    expect(marks(dawn).map((m) => m.characterId)).toEqual([
      'poisoner',
      'fortuneteller',
      'washerwoman',
      'librarian',
    ]);
    const dusk = apply(dawn, { type: 'NightStarted', night: 3 });
    expect(splitMarks(marks(dusk)).ribbon?.label).toBe('Red herring');
    expect(render('spyStack', true)).not.toContain('mini-mark more');
    expect(render('spyOverflow', false)).toMatch(
      /Felix \+2.*Leo’s pair \(Washerwoman\).*Nina’s pair \(Librarian\)/,
    );
    expect(render('spyOverflow', true)).toMatch(/mini-mark more[^>]+>\+2</);
  });
  it('keeps the Slayer’s use on the Spy ribbon and separates the poison warning from the other sources', () => {
    const { state } = playerExample('spyOverflow');
    const felix = (s: typeof state) => splitMarks(remindersFor(s.players.felix!, s));
    const { ribbon, tokens, poisoned } = felix(state);
    expect(ribbon?.label).toBe('Shot left');
    expect(poisoned).toBe(true);
    expect(tokens.slice(0, 3).map((m) => m.characterId)).toEqual([
      'poisoner',
      'monk',
      'fortuneteller',
    ]);
    const dawn = apply(state, { type: 'DawnReached', night: 2 });
    const dusk = apply(dawn, { type: 'NightStarted', night: 3 });
    expect(felix(dusk).poisoned).toBe(false);
    expect(felix(dusk).ribbon?.label).toBe('Shot ready');
    expect(felix(dusk).tokens[0]?.characterId).toBe('fortuneteller');
  });
  it('keeps the identity hidden in Tor and the other players private on a Traveller visit', () => {
    expect(render('tor', true)).not.toContain('Fortune Teller');
    expect(render('traveller', true)).toContain('Ella');
    expect(render('traveller', true)).not.toMatch(/Ivy|Theo|Owen/);
  });
});
