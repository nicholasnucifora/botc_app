import { createContext } from 'react';
import type { PlayerState } from '../../../engine/model/state';

/**
 * Who has the phone during a night step: shown small at the top of their screen, so the
 * Storyteller can see at a glance who they're with. It's only them (or the Minions together), so
 * it gives nothing away.
 */
export const PhoneHolders = createContext<readonly PlayerState[]>([]);
