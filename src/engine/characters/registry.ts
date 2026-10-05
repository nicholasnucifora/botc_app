import type { CharacterId } from '../model/types';
import { baron } from './tb/baron';
import { butler } from './tb/butler';
import { chef } from './tb/chef';
import { drunk } from './tb/drunk';
import { empath } from './tb/empath';
import { fortuneteller } from './tb/fortuneteller';
import { imp } from './tb/imp';
import { investigator } from './tb/investigator';
import { librarian } from './tb/librarian';
import { mayor } from './tb/mayor';
import { monk } from './tb/monk';
import { poisoner } from './tb/poisoner';
import { ravenkeeper } from './tb/ravenkeeper';
import { recluse } from './tb/recluse';
import { saint } from './tb/saint';
import { scarletwoman } from './tb/scarletwoman';
import { slayer } from './tb/slayer';
import { spy } from './tb/spy';
import { undertaker } from './tb/undertaker';
import { virgin } from './tb/virgin';
import { washerwoman } from './tb/washerwoman';
import { doomsayer } from './storyteller/doomsayer';
import { sentinel } from './storyteller/sentinel';
import { beggar } from './travellers/beggar';
import { bureaucrat } from './travellers/bureaucrat';
import { gunslinger } from './travellers/gunslinger';
import { scapegoat } from './travellers/scapegoat';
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
    imp,
    investigator,
    librarian,
    mayor,
    monk,
    poisoner,
    ravenkeeper,
    recluse,
    saint,
    scarletwoman,
    slayer,
    spy,
    undertaker,
    virgin,
    washerwoman,
    beggar,
    bureaucrat,
    gunslinger,
    scapegoat,
    thief,
    doomsayer,
    sentinel,
  ].map((module) => [module.id, module]),
);

/** The rules module for a character, or an empty generic one if it has no special rules yet. */
export function characterModule(id: CharacterId): CharacterModule {
  return MODULES.get(id) ?? { id };
}
