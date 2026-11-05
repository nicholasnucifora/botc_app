import type { CharacterModule } from '../types';

/** "If a player of your alignment is executed, you might be executed instead." */
export const scapegoat: CharacterModule = {
  id: 'scapegoat',
  dayNoticesWhen: 'nominations',
  dayNotices: (ctx) => [
    {
      tone: 'info',
      text: `${ctx.label(ctx.player.id)} is the Scapegoat (${ctx.player.travellerAlignment ?? 'alignment not set'}): if a player of their alignment is executed, they might be executed instead (your call).`,
    },
  ],
};
