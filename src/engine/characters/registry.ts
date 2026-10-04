import type { CharacterId } from '../model/types';
import { baron } from './tb/baron';
import { drunk } from './tb/drunk';
import { fortuneteller } from './tb/fortuneteller';
import { investigator } from './tb/investigator';
import { librarian } from './tb/librarian';
import { recluse } from './tb/recluse';
import { spy } from './tb/spy';
import { washerwoman } from './tb/washerwoman';
import type { CharacterModule } from './types';

const MODULES: ReadonlyMap<CharacterId, CharacterModule> = new Map(
  [baron, drunk, fortuneteller, investigator, librarian, recluse, spy, washerwoman].map(
    (module) => [module.id, module],
  ),
);

/** The rules module for a character, or an empty generic one if it has no special rules yet. */
export function characterModule(id: CharacterId): CharacterModule {
  return MODULES.get(id) ?? { id };
}
