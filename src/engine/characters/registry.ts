import type { CharacterId } from '../model/types';
import { baron } from './tb/baron';
import { butler } from './tb/butler';
import { chef } from './tb/chef';
import { drunk } from './tb/drunk';
import { empath } from './tb/empath';
import { fortuneteller } from './tb/fortuneteller';
import { investigator } from './tb/investigator';
import { librarian } from './tb/librarian';
import { poisoner } from './tb/poisoner';
import { recluse } from './tb/recluse';
import { spy } from './tb/spy';
import { washerwoman } from './tb/washerwoman';
import { bureaucrat } from './travellers/bureaucrat';
import { thief } from './travellers/thief';
import type { CharacterModule } from './types';

const MODULES: ReadonlyMap<CharacterId, CharacterModule> = new Map(
  [
    baron,
    butler,
    chef,
    drunk,
    empath,
    fortuneteller,
    investigator,
    librarian,
    poisoner,
    recluse,
    spy,
    washerwoman,
    bureaucrat,
    thief,
  ].map((module) => [module.id, module]),
);

/** The rules module for a character, or an empty generic one if it has no special rules yet. */
export function characterModule(id: CharacterId): CharacterModule {
  return MODULES.get(id) ?? { id };
}
