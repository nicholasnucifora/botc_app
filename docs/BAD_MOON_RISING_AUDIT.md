# Bad Moon Rising playtest checklist

The dedicated pass covered all 25 characters. Start with the [rules reference](RULES_BAD_MOON_RISING.md) for the detailed rulings. Each name below opens the official character page. **Changed** marks a case where a test exposed a problem in play. **Passed** means the specific check held.

## 1. Night order and Demon attacks

| Character                                                    | Result  | Check at the table                                                                                                                                                                           |
| ------------------------------------------------------------ | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Pukka](https://wiki.bloodontheclocktower.com/Pukka)         | Changed | Poison a Tea Lady before resolving yesterday’s attack on her neighbour. The neighbour loses that protection. Try again with an Innkeeper save, an Exorcist or a drunk Pukka.                 |
| [Shabaloth](https://wiki.bloodontheclocktower.com/Shabaloth) | Changed | Before waking the Demon, choose nobody or one eligible dead target from last night. Give any new starting clue immediately. Choosing the Goon during the new attack cannot undo the revival. |
| [Po](https://wiki.bloodontheclocktower.com/Po)               | Passed  | Choose nobody while drunk, miss a turn to the Exorcist, then pick three. Only attacks before the Goon succeed. A failed kill alone never charges the Po.                                     |
| [Zombuul](https://wiki.bloodontheclocktower.com/Zombuul)     | Passed  | Check the first apparent death, a second real death and an execution of a corpse. Skip the apparent corpse for living neighbours and public choices. Count the hidden Demon for victory.     |

## 2. Minions and the end of the game

| Character                                                                    | Result  | Check at the table                                                                                                                                                          |
| ---------------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Godfather](https://wiki.bloodontheclocktower.com/Godfather)                 | Passed  | Adjust the bag by one Outsider. Show the characters privately, without names. Two daytime Outsider deaths allow one kill. A night death gives none.                         |
| [Devil’s Advocate](https://wiki.bloodontheclocktower.com/Devil%27s_Advocate) | Passed  | Protect a Minion. Execution counts but the Minion lives and the Minstrel stays inactive. Check the repeat ban and expiry.                                                   |
| [Assassin](https://wiki.bloodontheclocktower.com/Assassin)                   | Changed | Choose the Goon first. The Goon changes sides and dies. Try with an already poisoned Assassin and the kill fails. Check the spent ability and the review.                   |
| [Mastermind](https://wiki.bloodontheclocktower.com/Mastermind)               | Passed  | Execute the last Demon at three. On the extra day, try no execution, an evil execution or executing a good Fool who survives. The execution decides it even if nobody dies. |

## 3. Outsiders and changing teams

| Character                                                    | Result  | Check at the table                                                                                                                                                                                             |
| ------------------------------------------------------------ | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Goon](https://wiki.bloodontheclocktower.com/Goon)           | Changed | Test first and later choices, including the Assassin and Courtier. Record the alignment change even if the Goon then dies.                                                                                     |
| [Lunatic](https://wiki.bloodontheclocktower.com/Lunatic)     | Changed | A pretend Pukka chooses on night one. Only the real Demon learns the choice. Check a small game without bluffs, a regular game with introductions and an impaired Lunatic.                                     |
| [Tinker](https://wiki.bloodontheclocktower.com/Tinker)       | Passed  | Try an optional night death while healthy, protected or poisoned. The Innkeeper’s protection expires at dawn.                                                                                                  |
| [Moonchild](https://wiki.bloodontheclocktower.com/Moonchild) | Changed | Choose once on learning of death. Use the target’s team then and the Moonchild’s sobriety at night. Try a Goon changing both ways, a new death after revival and a saved older game without the team recorded. |

## 4. Townsfolk and protection

| Character                                                        | Result  | Check at the table                                                                                                                                                |
| ---------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Grandmother](https://wiki.bloodontheclocktower.com/Grandmother) | Changed | After resurrection, pick the grandchild again before further attacks, in either seating order. Check a Pukka kill with and without new poison on the Grandmother. |
| [Sailor](https://wiki.bloodontheclocktower.com/Sailor)           | Passed  | Decide who drinks. Check sober survival and drunken death. A late revival waits for the next normal turn.                                                         |
| [Chambermaid](https://wiki.bloodontheclocktower.com/Chambermaid) | Passed  | Count actual wakes for the players’ own abilities. Exclude introductions and skipped turns. Keep unannounced deaths private on the selection screen.              |
| [Exorcist](https://wiki.bloodontheclocktower.com/Exorcist)       | Passed  | Stop the attack and tell the Demon who stopped it. Resolve old Pukka poison, preserve a Po charge and disallow consecutive choices of the same person.            |
| [Innkeeper](https://wiki.bloodontheclocktower.com/Innkeeper)     | Changed | If the Innkeeper chooses themself and becomes drunk, neither target is safe. Confirm the explanation at night and in review.                                      |
| [Gambler](https://wiki.bloodontheclocktower.com/Gambler)         | Passed  | Try a correct guess, a wrong one and the same wrong guess while protected.                                                                                        |
| [Gossip](https://wiki.bloodontheclocktower.com/Gossip)           | Passed  | Record a true statement while drunk. Check the Gossip after sobering up at dusk, when poisoned at night and when already dead.                                    |
| [Courtier](https://wiki.bloodontheclocktower.com/Courtier)       | Changed | Name the Goon first and spend the choice. Try after somebody else chose the Goon. Check the normal three nights and days of drunkenness.                          |
| [Professor](https://wiki.bloodontheclocktower.com/Professor)     | Changed | Revive a Sailor and a Chambermaid in separate games. Only the later turn runs tonight. An Outsider stays dead. A starting clue is given immediately.              |
| [Minstrel](https://wiki.bloodontheclocktower.com/Minstrel)       | Passed  | Compare a dead Minion with one saved from execution. Check the effect through the following day and its expiry at dusk.                                           |
| [Tea Lady](https://wiki.bloodontheclocktower.com/Tea_Lady)       | Passed  | Check both living neighbours, including across an apparently dead Zombuul. Recheck protection when the Tea Lady becomes poisoned.                                 |
| [Pacifist](https://wiki.bloodontheclocktower.com/Pacifist)       | Changed | Ask the Storyteller who saves an executed Fool. A Pacifist save preserves the Fool’s protection. Check the source in review.                                      |
| [Fool](https://wiki.bloodontheclocktower.com/Fool)               | Changed | Try a second lethal attack after either execution save. Only the Fool saved by someone else still has their own protection.                                       |

## 5. Repeat the checks

- Run `npm test -- src/engine/characters/bmr/bmr.test.ts src/engine/history/recap.test.ts` for [individual decisions](../src/engine/characters/bmr/bmr.test.ts) and [what the group sees afterwards](../src/engine/history/recap.test.ts). Add the smallest failing example before changing a ruling.
- Run `npx tsx scripts/audit-bmr.ts` to repeat 2,200 games with 5–15 regular players, with and without Travellers. This pass included all 18 Travellers. The check reads back the saved events, checks the winner in review and stats, and reports the seed of a failing game. It uses no real players or host data.
- Run `npm run check` for the whole app, including the [cross-script Fabled and Loric cases](../src/engine/testing/scriptAudit.test.ts). Run the formatting check and production build before publishing.
- In Chrome at 360 pixels, repeat the pretend Pukka handoff, the small-game introduction, a Shabaloth revival and attacks, the Courtier and Assassin with the Goon, a self-drunk Innkeeper, a Pacifist saving the Fool and the Moonchild’s choice across a reload. Check the private and public sides separately. Open the updated guides from their short summaries.

## Calls that still belong at the table

The Storyteller judges a Gossip’s statement, picks a Tinker death, assigns drunkenness and decides whether to save or revive someone. The phone cannot hear the public Moonchild claim or judge whether it happened promptly. Record it when announced.

The [Goon example](https://wiki.bloodontheclocktower.com/Goon#Examples) specifically covers the Courtier pointing at a token. The app follows that example. It also treats the Lunatic’s pretend attack as having no real ability to trigger the Goon. The [existing app rulings](RULES_BAD_MOON_RISING.md#6-sources) remain worth checking with the group, especially the Assassin against a fresh Zombuul.

This pass used simulated tables and touch input in desktop Chrome. Real Android use, every possible combination of extra abilities and every custom script remain outside those results. For a first in-person check, try the Pukka with the Innkeeper. Next try the Shabaloth with a Grandmother or a Professor, and check the order together in the review.
