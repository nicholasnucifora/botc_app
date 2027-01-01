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
  it('keeps the identity hidden in Tor and the other players private on a Traveller visit', () => {
    expect(render('tor', true)).not.toContain('Fortune Teller');
    expect(render('traveller', true)).toContain('Ella');
    expect(render('traveller', true)).not.toMatch(/Ivy|Theo|Owen/);
  });
});
