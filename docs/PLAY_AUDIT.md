# Playing the three scripts

All three scripts completed the game checks below. I would keep Trouble Brewing as the familiar baseline, try Sects & Violets next and give Bad Moon Rising the most time at the table. The biggest risks showed up when somebody changed character, came back to life or appeared to die.

The [Trouble Brewing audit](TROUBLE_BREWING_AUDIT.md) checks each of the 22 characters, including the Butcher’s second execution, private clues and protections on mixed scripts.

The [dedicated Bad Moon Rising pass](BAD_MOON_RISING_AUDIT.md) follows up on this overview with one row per character, the fixes, and a repeatable set of checks.

## What to try first

| Script                                        | What to watch                                                                                                                                      | What changed in this pass                                                                                                                                                                                                                                                                |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Trouble Brewing](RULES_TROUBLE_BREWING.md)   | Try a familiar game with one extra rule. A Fibbin clue is a useful first test because the Storyteller knows exactly what the recipient should see. | The Fibbin stays spent across a character change or revival. A Ventriloquist save counts as an execution and appears in the review.                                                                                                                                                      |
| [Sects & Violets](RULES_SECTS_AND_VIOLETS.md) | Start with an ordinary night of information, then try a Pit-Hag change. Check that the new character learns their starting clue before dawn.       | Starting information follows a new token. The Philosopher’s drunkenness follows the copied character. A new Evil Twin gets an opposing partner. A team change can require another private introduction. A Pit-Hag death now asks for follow-up decisions such as Sweetheart drunkenness. |
| [Bad Moon Rising](RULES_BAD_MOON_RISING.md)   | Try one survival effect before combining several. Watch who really died, who appeared to die, and what the table is allowed to know.               | The Mastermind gets the extra day even at two living players. A Zombuul’s apparent death changes living neighbours and eligible choices. The Chambermaid counts a player who actually woke to see a card. A revived Grandmother gets a fresh grandchild choice.                          |

## Travellers, Fabled and Loric

The [Traveller checklist](TRAVELLER_AUDIT.md) covers all 18 across the three scripts and a mixed sheet. The scenarios check arrival, night turns, day actions, exile and leaving. The Cacklejack test now also checks that changing a character clears spent personal powers without resetting the Fibbin.

| Where to look           | What the app helps with                                                                                                                                                                       |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Setup and dealing       | Sentinel counts, Revolutionary partners, Gardener assignments, Bootlegger additions, automatic Djinn rules on the public sheet, Pope duplicates and the Storm Catcher’s named character.      |
| Private information     | Fibbin use, Knaves speakers, Duchess visits, Tor’s hidden identities, Zenomancer goals and Deus ex Fiasco reminders. The Storyteller still judges which information is suitable.              |
| Day and night actions   | Buddhist timing, Angel and Hell’s Librarian consequences, Doomsayer calls, Toymaker passes, Spirit of Ivory limits and Hindu returns.                                                         |
| Nominations and endings | A Ventriloquist save is a Storyteller decision. The Fiddler contest and Ferryman vote restoration have separate steps.                                                                        |
| Managed at the table    | Big Wig speaking turns and God of Ug hat changes and double votes rely on the group. The app explains them at the start. It cannot hear a speech, judge a claim or infer a private agreement. |

## What the checks establish

- 3,300 simulated games across the three scripts, 1,100 per script with 5–15 regular players. Every base character and all 18 Travellers appeared on each applicable script.
- 750 additional simulations with an extra rule, ten per script for each of 14 Fabled and 11 Loric. The Djinn cases use a Bootlegger supplement that puts the Recluse and Sage together on the public sheet.
- The simulations ran through 19,802 nights. Each game reached an ending, reopened from a validated copy of its history, produced a review with the same winner and went through the stats calculations. This checks that the app can complete those journeys. Specific scenario tests check the rules. A simulated game can finish successfully with a wrong ruling.
- The [cross-script checks](../src/engine/testing/scriptAudit.test.ts) retain one example per script and extra in the normal test run. These start with seated players. Dedicated tests cover preparation and individual actions. No simulation guarantees every optional ability fired.
- At 360 pixels wide in Chrome, checks included the Pit-Hag’s private choice, both Twin handoffs, the Chambermaid after a reload, the Mastermind’s extra day, Tea Lady protection past a Zombuul, the Ventriloquist save and the Fibbin and Angel review. These used isolated games with test names. No real games were changed.

## Calls worth agreeing on before play

- The [Pit-Hag guide](https://wiki.bloodontheclocktower.com/Pit-Hag) describes changing a Traveller into a regular character as optional. The app permits the choice. Agree on it before dealing because the public Traveller token would have to change.
- The app treats a Philosopher choosing while drunk or poisoned as having spent the choice without gaining a working ability. It keeps up the appearance of the chosen role at night. This is the existing interpretation in the Sects & Violets notes.
- Testing priorities before custom scripts are several simultaneous gained abilities, repeated changes of the same token in one night and conflicting end conditions across scripts. The mixed-sheet checks are samples. They do not certify every combination, real-world timing on Android or decisions made away from the phone.
