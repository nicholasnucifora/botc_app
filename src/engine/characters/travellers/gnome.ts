import { gnomeOpportunity } from '../../day/gnome';
import { note, strong, who } from '../../day/note';
import type { CharacterModule } from '../types';

export const gnome: CharacterModule = {
  id: 'gnome',
  dayNoticesWhen: 'nominations',
  dayNotices({ state, player, impaired }) {
    const opportunity = gnomeOpportunity(state, player.id);
    if (!opportunity) return [];
    const { amigo, nominator, manual } = opportunity;
    if (impaired)
      return [
        {
          tone: 'warning',
          parts: note`${impaired}. If ${who(amigo)} is nominated, the Gnome can’t kill the nominator.`,
        },
      ];
    const act = { label: 'Gnome kill', kind: 'gnome' as const, actorId: player.id };
    if (nominator)
      return [
        {
          tone: 'warning',
          parts: note`${who(nominator)} nominated ${who(amigo)}. Before voting, ${who(player)} (Gnome) may ${strong('kill ', who(nominator))}. Don’t prompt them. The vote still happens.`,
          act: { ...act, playerId: nominator.id },
        },
      ];
    return [
      {
        tone: 'info',
        parts: note`If ${who(amigo)} is nominated, ${who(player)} (Gnome) may ${strong('kill the nominator')} before voting starts. Don’t prompt them. The vote still happens.`,
        ...(manual && { act }),
      },
    ];
  },
};
