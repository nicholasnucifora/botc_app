# Custom sheets

The [official Script Tool guide](https://wiki.bloodontheclocktower.com/Script_Tool) describes choosing a public list of possible characters and preparing a night sheet. The [designer’s examples](https://bloodontheclocktower.com/blogs/news/behind-the-curtain-6-the-teensyville-fair) use 13 Townsfolk, 4 Outsiders, 4 Minions and 4 Demons for a full sheet. For 5–6 players, try 6, 2, 2 and 1 or 2. These are design targets. Trouble Brewing itself has one Demon.

- Choose Import script on Home or Import in the editor. Paste JSON or open a JSON file from the [Script Tool](https://script.bloodontheclocktower.com/) or [BOTC Scripts](https://www.botcscripts.com/). Review the name, optional author and list before saving. Both plain IDs and objects with an ID work. Copy JSON or Export JSON on a saved sheet returns the public metadata and IDs in their original order. It excludes custom instructions, images and overrides.
- Unsupported characters stay on the saved sheet. Show their names or unknown IDs and keep the sheet out of games, bags and player links. Availability follows the current roster. To use a variation, edit a copy and remove or replace those entries. The original stays intact.
- Tap a team heading to add or remove characters. Counts above the usual targets turn red in the editor. Legal sheets remain playable.
- The editor offers the union of the three supported editions once per character. Travellers, Fabled and Loric remain separate. No custom abilities or night order. The player sheet shows every possibility and all [Djinn rules](https://wiki.bloodontheclocktower.com/Djinn) regardless of who draws what.
- Show ordinary player counts that have at least one legal deal. Check each Demon and Minion combination for setup changes, leave a token for the Drunk and allow for three bluffs when needed. Exclude Travellers. Optional rules and hand picks can change the possibilities. The bag and setup checks still apply. A playable size does not guarantee a balanced script.
- A sheet belongs to one location. Save changes as a new named copy, keeping older bags usable. Archive to tidy the home screen. Games keep the public sheet in their creation event so reviews, stats and explicit game moves work without moving the library.
- Open the player sheet and choose Print or save PDF. Print one per player, send the PDF to the group or copy the read-only player link. The link contains only the title, optional author and public list. It stays usable after archiving. The official Script Tool can also open the exported character list. Use for your group's personal games in line with the [community policy](https://bloodontheclocktower.com/pages/community-created-content-policy).

The editor and saved sheet warn the Storyteller when a character cannot fit **any** standard bag. For instance, a [Drunk](https://wiki.bloodontheclocktower.com/Drunk) needs an unused Townsfolk separate from the bluffs. A sheet with a [Librarian](https://wiki.bloodontheclocktower.com/Librarian) and a [Vortox](https://wiki.bloodontheclocktower.com/Vortox) should list at least one Outsider. Otherwise, when zero is true, there is no on-sheet Outsider for the required false clue. These warnings leave the choice with the author and stay off player handouts.

## Private bag tips

Once the counts fit, both bag builders can suggest changes. A tip never changes the bag or prevents a deal. The [setup guide](https://wiki.bloodontheclocktower.com/Setup) suggests caution with certain roles at five or six players. [Spirit of Ivory](https://wiki.bloodontheclocktower.com/Spirit_of_Ivory) can limit multiple conversions. The Pukka with both Sage and Ravenkeeper prompts a warning about [poison at death](https://wiki.bloodontheclocktower.com/Pukka). Any suggested replacement is on this sheet and outside the current bag, bluffs and Drunk token. The remaining tips are design suggestions for this app, including how many deaths or unreliable clues might be fun, spare clues on this sheet, a Librarian with no false Outsider token under Vortox, and possible clashes with bluffs. See also [Storytelling tips](https://tom.coffee/writing/2025_03_16_storytelling_tips_botc/).

## Mixed sheet checks

Run `npx tsx scripts/audit-mixed-endings.ts` to check 17,808 Pit-Hag death orders and 49,536 possible next-day executions. A separate table model tracks living players, apparent deaths, Scarlet Woman succession and the Evil Twin with a good Traveller partner. Compare each result with the replayed night, including how many deaths the Storyteller should be asked to resolve. Include three to seven surviving non-Travellers, a fresh Pukka or Zombuul alongside the Imp, and cases with an impaired Minion. See [the succession ruling](RULES_TROUBLE_BREWING.md#45-scarlet-woman-check-whenever-the-demon-dies).

Run `npx tsx scripts/audit-hit-order.ts` to compare 27,216 ordered Shabaloth and charged Po attacks with separately calculated results. This covers protection, poisoning, Goon conversion, succession and the point at which play stops. [Focused tests](../src/engine/characters/bmr/mixedTurns.test.ts) check private selections and follow-up decisions. See the [mixed rulings](RULES_BAD_MOON_RISING.md) for app conventions.

Run `npx tsx scripts/audit-sheets.ts` for 330 repeatable games on each of the [14 test sheets](../src/engine/testing/mixedSheets.ts). The sheets stay in the test suite. They are deliberately awkward examples, with no claim of balance.

| Test sheet        | What it puts together                                           |
| ----------------- | --------------------------------------------------------------- |
| Night Shift       | Dreamer, Spy, Recluse, Vortox, Chambermaid and false clues      |
| Changing Hands    | Pit-Hag, Barber, Drunk, Scarlet Woman and several Demon types   |
| Stay of Execution | Survival, execution consequences, Mastermind and vote tracking  |
| Head Count        | Baron, Godfather and opposing Demon setup changes               |
| Second Chances    | Revival, death clues, succession and new characters             |
| After Midnight    | Day claims, madness, nomination records and night kills         |
| Borrowed Time     | Multiple protections, poison and Assassin                       |
| The Last Vote     | Voting history, madness, twins and competing win conditions     |
| One Witness       | A small pool with both registration exceptions and one Demon    |
| No Outsiders      | Zero Outsider supply and a possible reduction                   |
| Thin Ice          | A valid small sheet with no spare token for the Drunk           |
| A Narrow Escape   | Restricted Minions and Demons that all change setup             |
| False Dawn        | Small pool, poison, false clues and character changes           |
| Hard Choices      | A small pool with forced Outsider changes, a Goon and a Zombuul |

Each run cycles playable sizes, validates generated and partially pinned bags, checks the public link and automatic jinx announcements, deals all Travellers across the games on each sheet and exercises every selectable Fabled and Loric. It restores the log partway through, checks public dawn changes and compares the game result with the recap and statistics. Optional bag checks cover successful rolls with Sentinel, Pope, Tor, Toymaker and combinations. A rule can need more spare tokens than the sheet has. Optional rules in game simulations may be added to a deal for stress testing.

A character appearing in a deal does not mean every branch of its ability ran. [Focused tests](../src/engine/setup/mixedSheets.test.ts) exercise actual choices, token order, repeated visits, mandatory false information and the difference between starting clues and recurring turns. For the Vigormortis setup convention and private registration decisions see the [mixed rulings](RULES_SECTS_AND_VIOLETS.md#2-setup). Use a real table for pacing, balance and judgement calls.

Run `npx tsx scripts/audit-custom.ts` to stress-test all 72 characters together in addition to the three edition audits. A dealt pairing checks the two can share a game. Focused tests check specific interactions.
