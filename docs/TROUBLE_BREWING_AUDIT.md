# Trouble Brewing at the table

The most useful rehearsal is a Butcher game with an Undertaker. Execute someone, let the Butcher nominate, then resolve the second vote. If both die by execution, the Storyteller picks which death to show. The player sees one token. Reload with the phone on each side of the handoff. Check the selected player and token in the finished game.

## What was checked

| Character      | Cases covered and findings                                                                                                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Washerwoman    | Checked Spy, Apprentice, poisoning, duplicate clues and fresh roles. Suggestions now avoid exposing the answer through an obvious Traveller decoy.                                                                 |
| Librarian      | Zero is available when the only Outsider can register away. A second ordinary Outsider, impaired Recluse or Barista truth prevents that shortcut.                                                                  |
| Investigator   | Checked real and pretend Minions, a poisoned subject versus a poisoned investigator and forced false clues with a Vortox.                                                                                          |
| Chef           | The Spy and Recluse can count differently in each pair. The Storyteller now sees the missing middle counts, including one pair between two evil neighbours.                                                        |
| Empath         | Checked seating changes, absent neighbours, a single remaining neighbour, good and evil Travellers, Spy, Recluse and Barista truth.                                                                                |
| Fortune Teller | Checked fixed red herrings, dead targets, old and new Imps and the Barista. The Pit-Hag and Philosopher now ask privately for a missing mark, just as the Apprentice and Cacklejack do.                            |
| Undertaker     | Checked no execution, corpse, exile, survival, two execution deaths, a restored ability and a later character change. The first apparent Zombuul death by execution counts once.                                   |
| Monk           | Tested protection with a second protector, an impaired source, Imp self-attacks and a Drunk who believes they are the Monk.                                                                                        |
| Ravenkeeper    | Checked a night death before and after a role change, including an impaired actor. A role added to a corpse no longer creates a retroactive turn.                                                                  |
| Virgin         | Checked real Townsfolk, Spy, Drunk, an Apprentice who cannot be nominated, Bishop, Butcher and a recorded nomination during a change of players. A Storyteller nomination spends the use and leaves the vote open. |
| Slayer         | Checked a spent or poisoned shot, Recluse registration, Scarlet Woman thresholds, Travellers and a pretend shot under Barista truth.                                                                               |
| Soldier        | Checked poison, Monk and Innkeeper overlap and an attack redirected by the Mayor.                                                                                                                                  |
| Mayor          | Checked three living players, counting Travellers, execution of a corpse, team changes, restored abilities, blocked redirects and the simultaneous Vortox win.                                                     |
| Butler         | Two choices through the Barista now keep both names in the private note. A repeated choice of the same player shows one Master.                                                                                    |
| Drunk          | A Barista can require an accurate clue. The Drunk still lacks the Townsfolk ability, including on Slayer shots, Virgin nominations and Monk protections.                                                           |
| Recluse        | Checked optional registrations in starting clues, neighbour counts, Demon checks and after death. The Storyteller decides.                                                                                         |
| Saint          | Checked execution death, survival, impairment and the warning on the Butcher’s second round.                                                                                                                       |
| Poisoner       | Checked first-night timing, disabled registrations, an impaired Demon and effects ending when the source dies or changes character.                                                                                |
| Spy            | Checked separate left and right registrations, poisoning, the Apprentice and the Barista’s requirement to give real information.                                                                                   |
| Scarlet Woman  | Checked the count immediately before death, including zero to four extra Travellers, poisoning and the separate Imp starpass.                                                                                      |
| Baron          | Checked bag counts, the Drunk’s displayed token, Sentinel adjustments, Pope copies and prepared bags.                                                                                                              |
| Imp            | Checked self-attacks, protected targets, blocked and successful succession, Mayor choices and the Toymaker. An Imp saved by an Innkeeper no longer passes the role.                                                |

## Repeatable checks

- `npm run check` includes the focused [Trouble Brewing cases](../src/engine/characters/tb/interaction.test.ts), setup, nominations, other nights, Travellers, Fabled and Loric, game review and moving finished games.
- `npx tsx scripts/audit-tb.ts` plays synthetic games with five to fifteen ordinary players. It checks that games reopen, end, produce a review and count in stats. It also checks public dawn announcements. All 396 character and Traveller pairs and all 550 character and Fabled or Loric pairs appeared. Pairing counts measure who was present together. A game may end before a given ability fires.
- `npx tsx scripts/audit-tb-sequences.ts` checks expected outcomes using the seats, teams and effects in the fixtures. It covers 3,600 Chef cases, 92,160 Empath cases, 8,064 Fortune Teller cases, 1,280 Imp attacks and 160 Slayer cases. Some arrangements isolate one rule and could occur only with extra characters or changes during play.
- `npx tsx scripts/audit-crossovers.ts` exercises voting changes and repeated returns to life. Run `scripts/audit-snv-sequences.ts`, `scripts/audit-snv.ts` and `scripts/audit-bmr.ts` with the same command for the other two scripts.
- Headless Chrome at 360 pixels wide covered the private and public day screens, Bishop arrival, extra execution warnings, starting clues, Drunk with Barista, a protected Imp, Mayor and Vortox, both mid-game red herring prompts, all 14 revised guide entries and the Undertaker handoff with and without Tor. Tested touch and reloads locally with synthetic people.

## Rulings and limits

The [rules and sources](RULES_TROUBLE_BREWING.md#cross-script-and-traveller-rulings) explain which calls remain with the Storyteller. We treat both Butler choices as restrictions and keep a single existing red herring for later copies. The app leaves vote enforcement to the table. The standard sheet does not record every nomination. A change of nominator can only be reconstructed when a nomination was recorded.

The automated runs do not cover every timing of several simultaneous changes, narration at the table, custom house rules, or a physical Android handoff. For a second rehearsal, try a Drunk who thinks they are the Slayer with a Barista, then repeat with a real Slayer and a Scarlet Woman at four and five living non-Travellers.
