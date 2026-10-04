import type { CharacterId } from '../model/types';
import { baron } from './tb/baron';
import type { CharacterModule } from './types';

const MODULES: ReadonlyMap<CharacterId, CharacterModule> = new Map(
  [baron].map((module) => [module.id, module]),
);

/** The rules module for a character, or an empty generic one if it has no special rules yet. */
export function characterModule(id: CharacterId): CharacterModule {
  return MODULES.get(id) ?? { id };
}
