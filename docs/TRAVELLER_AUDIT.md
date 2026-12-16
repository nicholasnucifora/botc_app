# Traveller checks

The [general Traveller rules](https://wiki.bloodontheclocktower.com/Travellers) apply across scripts. The links below are the official character references. The character tests and the scenarios in the three rules documents cover the following decisions and interactions.

| Traveller                                                              | Checks                                                                    |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| [Thief](https://wiki.bloodontheclocktower.com/Thief)                   | Negative vote, double turn and exile after a vote                         |
| [Bureaucrat](https://wiki.bloodontheclocktower.com/Bureaucrat)         | Triple vote, double turn and exile after a vote                           |
| [Barista](https://wiki.bloodontheclocktower.com/Barista)               | True information, extra turns and separate recipients after a role change |
| [Harlot](https://wiki.bloodontheclocktower.com/Harlot)                 | Consent, impairment and possible deaths                                   |
| [Butcher](https://wiki.bloodontheclocktower.com/Butcher)               | Second nomination after a first execution, including survival             |
| [Cacklejack](https://wiki.bloodontheclocktower.com/Cacklejack)         | Daytime immunity, changes at night and new abilities                      |
| [Gunslinger](https://wiki.bloodontheclocktower.com/Gunslinger)         | First tally and eligible voters                                           |
| [Matron](https://wiki.bloodontheclocktower.com/Matron)                 | Ordered swaps and updated neighbours                                      |
| [Gangster](https://wiki.bloodontheclocktower.com/Gangster)             | Living neighbours, agreement, refusals and protection                     |
| [Bone Collector](https://wiki.bloodontheclocktower.com/Bone_Collector) | Temporary ability recovery and loss of the source                         |
| [Judge](https://wiki.bloodontheclocktower.com/Judge)                   | Passing or blocking an execution and restoring the previous leader        |
| [Apprentice](https://wiki.bloodontheclocktower.com/Apprentice)         | Ability choices by side and script, including late arrivals               |
| [Beggar](https://wiki.bloodontheclocktower.com/Beggar)                 | Token transfers, use, undo, death and resurrection                        |
| [Deviant](https://wiki.bloodontheclocktower.com/Deviant)               | Exile support and surviving a successful call                             |
| [Scapegoat](https://wiki.bloodontheclocktower.com/Scapegoat)           | Replacement on an ordinary execution or Virgin trigger                    |
| [Gnome](https://wiki.bloodontheclocktower.com/Gnome)                   | Amigo announcement, timing and the actual nominator                       |
| [Bishop](https://wiki.bloodontheclocktower.com/Bishop)                 | Opposing nomination, reset and Storyteller immunity to a curse            |
| [Voudon](https://wiki.bloodontheclocktower.com/Voudon)                 | Eligible hands, ghost votes, ties and loss of the ability                 |

## Repeat the checks

Run `npm run check`. The tests in `src/engine/characters/travellers/audit.test.ts` use every listed script with a playable character sheet and a small mixed sheet in the official script format. For each Traveller, check first-night information and turns, join as a good Traveller during play, try the ability, then check the effects of departure and exile separately. The random games also draw Travellers from the entire catalogue.

For phone checks, open nominations with the grimoire hidden and revealed. Check each night role and hand the phone over for the four player choices. With two evil Travellers, reload the private Demon card and check that the recipient list stays hidden. Check day controls at 360 pixels wide, especially when both Gangster neighbours agree and when a Beggar has multiple tokens.

The mixed sheet tests combinations of supported characters. A script editor, arbitrary homebrew abilities and every possible combination of role changes are outside these checks. The Storyteller still counts nominations and votes at the table on scripts without Flowergirl or Town Crier.
