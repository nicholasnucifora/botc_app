import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect } from 'vitest';
import { gameStats, playedGame } from '../../engine/history/stats';
import { seatEvents } from '../../engine/testing/builders';
import { WinRateChart } from './WinRateChart';

it('lists players by their latest win rate, even when someone played more games', () => {
  const stats = gameStats(
    Array.from({ length: 5 }, (_, index) =>
      playedGame({
        id: String(index),
        endedAt: index,
        duration: 1000,
        events: [
          ...seatEvents([
            ['Jo', 'imp'],
            [index < 3 ? 'Kit' : 'Cam', 'chef'],
            ['Ella', 'empath'],
            ['Theo', 'monk'],
            ['Sam', 'slayer'],
          ]),
          { type: 'GameEnded', winner: index < 3 ? 'good' : 'evil', reason: 'Test' },
        ],
      })!,
    ),
  );
  const chart = renderToStaticMarkup(
    createElement(WinRateChart, {
      stats,
      everyone: stats.players,
      person: (player) => ({ name: player.name, photo: null }),
    }),
  );
  expect(chart).toMatch(/Hide Kit, 100%, 3 games.*Hide Ella, 60%, 5 games.*Hide Jo, 40%, 5 games/);
});
