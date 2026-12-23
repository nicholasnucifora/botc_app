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
import { po, pukka, shabaloth, zombuul } from './bmr/demons';
import { assassin, devilsadvocate, godfather, mastermind } from './bmr/minions';
import { goon, lunatic, moonchild, tinker } from './bmr/outsiders';
import {
  chambermaid,
  courtier,
  exorcist,
  fool,
  gambler,
  gossip,
  grandmother,
  innkeeper,
  minstrel,
  pacifist,
  professor,
  sailor,
  tealady,
} from './bmr/townsfolk';
import { clockmaker } from './snv/clockmaker';
import { artist, savant } from './snv/dayTownsfolk';
import { fanggu, nodashii, vigormortis, vortox } from './snv/demons';
import { dreamer } from './snv/dreamer';
import { flowergirl } from './snv/flowergirl';
import { juggler } from './snv/juggler';
import { mathematician } from './snv/mathematician';
import { cerenovus, eviltwin, pithag, witch } from './snv/minions';
import { oracle } from './snv/oracle';
import { barber, klutz, mutant, sweetheart } from './snv/outsiders';
import { philosopher } from './snv/philosopher';
import { sage } from './snv/sage';
import { seamstress } from './snv/seamstress';
import { snakecharmer } from './snv/snakecharmer';
import { towncrier } from './snv/towncrier';
import { ventriloquist } from './storyteller/ventriloquist';
import { doomsayer } from './storyteller/doomsayer';
import { deusExFiasco } from './storyteller/deusExFiasco';
import { duchess } from './storyteller/duchess';
import { sentinel } from './storyteller/sentinel';
import { beggar } from './travellers/beggar';
import { bureaucrat } from './travellers/bureaucrat';
import { gangster } from './travellers/gangster';
import { cacklejack } from './travellers/cacklejack';
import { gnome } from './travellers/gnome';
import { gunslinger } from './travellers/gunslinger';
import { scapegoat } from './travellers/scapegoat';
import { barista, bonecollector, butcher, deviant, harlot } from './travellers/snvTravellers';
import { thief } from './travellers/thief';
import { apprentice, bishop, judge, matron } from './travellers/bmrTravellers';
import type { NightBehaviour } from '../night/behaviour';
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
    cacklejack,
    gangster,
    gnome,
    gunslinger,
    scapegoat,
    thief,
    grandmother,
    sailor,
    chambermaid,
    exorcist,
    innkeeper,
    gambler,
    gossip,
    courtier,
    professor,
    minstrel,
    tealady,
    pacifist,
    fool,
    tinker,
    moonchild,
    goon,
    lunatic,
    godfather,
    devilsadvocate,
    assassin,
    mastermind,
    zombuul,
    pukka,
    shabaloth,
    po,
    apprentice,
    matron,
    judge,
    bishop,
    clockmaker,
    dreamer,
    snakecharmer,
    mathematician,
    flowergirl,
    towncrier,
    oracle,
    savant,
    seamstress,
    philosopher,
    artist,
    juggler,
    sage,
    mutant,
    sweetheart,
    barber,
    klutz,
    eviltwin,
    witch,
    cerenovus,
    pithag,
    fanggu,
    vigormortis,
    nodashii,
    vortox,
    barista,
    harlot,
    butcher,
    bonecollector,
    deviant,
    doomsayer,
    ventriloquist,
    deusExFiasco,
    duchess,
    sentinel,
  ].map((module) => [module.id, module]),
);

/** The rules module for a character, or an empty generic one if it has no special rules yet. */
export function characterModule(id: CharacterId): CharacterModule {
  return MODULES.get(id) ?? { id };
}

/** A fresh token gets a starting visit, even on a later night. */
export function startsWithVisit(
  id: CharacterId,
  first: readonly string[],
  other: readonly string[],
) {
  return first.includes(id) && (!other.includes(id) || !!characterModule(id).firstNight);
}

/**
 * What a character does when they wake on this night. Some differ on the first night: the
 * game's, or (`first`) someone's first night with an ability they gained.
 */
export function nightBehaviour(
  id: CharacterId,
  night: number,
  first = night === 1,
): NightBehaviour | undefined {
  const module = characterModule(id);
  return first && module.firstNight ? module.firstNight : module.night;
}
