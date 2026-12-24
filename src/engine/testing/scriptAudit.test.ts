import { it, expect } from 'vitest';
import { extras, options } from './scriptExtras';
import { TROUBLE_BREWING, SECTS_AND_VIOLETS, BAD_MOON_RISING } from '../../data/scripts';
import { playableIds } from '../../data/scripts/custom';
import { randomGame } from './randomGame';
import { loggedEventSchema } from '../model/events';
import { replay } from '../reducer';
import { gameRecap } from '../history/recap';
import { playedGame } from '../history/stats';
import { openingAnnouncements } from '../setup/announcements';
import { gameScript } from '../setup/bootlegger';

const mixed = {
  id: 'custom-' + 'a'.repeat(32),
  name: 'All three editions',
  characterIds: playableIds,
};
for (const script of [TROUBLE_BREWING, SECTS_AND_VIOLETS, BAD_MOON_RISING, mixed]) {
  it.each(extras)(
    script.name + ' with $name can be announced, played, reopened and reviewed',
    ({ id }) => {
      const log = randomGame(script, 9, extras.findIndex((c) => c.id === id) + 1, (s) =>
        options(s, id),
      );
      const stored = loggedEventSchema.array().parse(JSON.parse(JSON.stringify(log)));
      const events = stored.map((e) => e.event);
      const setup = replay(
        events.slice(
          0,
          events.findIndex((e) => e.type === 'NightStarted'),
        ),
      );
      expect(
        openingAnnouncements(setup, gameScript(setup)).some((a) => a.character.id === id),
      ).toBe(true);
      const state = replay(events);
      expect(state.result).not.toBeNull();
      expect(playedGame({ id, events, endedAt: 60000, duration: 60000 })).toBeTruthy();
      const review = gameRecap(stored, script);
      expect(review.at(-1)).toMatchObject({ kind: 'over', winner: state.result?.winner });
    },
  );
}
