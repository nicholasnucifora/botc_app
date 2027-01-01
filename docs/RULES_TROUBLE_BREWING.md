# Trouble Brewing — Rules Reference (engine spec)

This is the rules spec the app is built and tested against. Every rule the engine enforces should trace back to a line here, and every line here should be backed by an official source (listed at the bottom). If the app ever disagrees with this document, one of them is a bug.

**Legend**

- ★ **Storyteller's choice.** The app must _ask_, never decide. It may list the legal options.
- ⚠ **Easy to get wrong.** Needs a dedicated test.

---

## 1. Setup

### 1.1 Character counts (Trouble Brewing, 5–15 players)

Travellers are **not** counted here. Up to 5 Travellers may be added on top (max 20 people).

| Players | Townsfolk | Outsiders | Minions | Demon |
| ------- | --------- | --------- | ------- | ----- |
| 5       | 3         | 0         | 1       | 1     |
| 6       | 3         | 1         | 1       | 1     |
| 7       | 5         | 0         | 1       | 1     |
| 8       | 5         | 1         | 1       | 1     |
| 9       | 5         | 2         | 1       | 1     |
| 10      | 7         | 0         | 2       | 1     |
| 11      | 7         | 1         | 2       | 1     |
| 12      | 7         | 2         | 2       | 1     |
| 13      | 9         | 0         | 3       | 1     |
| 14      | 9         | 1         | 3       | 1     |
| 15      | 9         | 2         | 3       | 1     |

**Baron** (setup ability): +2 Outsiders, −2 Townsfolk. Example: 7 players with Baron = 3 TF / 2 OS / 1 MN / 1 DM.

With the [Pope](https://wiki.bloodontheclocktower.com/Pope), include at least one repeated Townsfolk or Outsider. Start from the normal split after modifiers. Each additional copy replaces a Townsfolk, so an extra Outsider needs an original Outsider and changes the split. Multiple roles may repeat and each holder gets their own turn and clue. ★ A repeated role may be one of the Demon’s three different bluffs. Single in-play roles stay unavailable. Never identify which bluffs are in play on the Demon’s screen. The Drunk may believe a repeated Townsfolk, as in the official example. The app uses the bag’s chosen cover token for each Drunk.

Otherwise, no duplicate characters in Trouble Brewing. The [setup rules](https://wiki.bloodontheclocktower.com/Setup#Add_and_Remove_Characters) use the script’s character tokens. The [Apprentice rules](https://wiki.bloodontheclocktower.com/Apprentice) explain the one-token limit. An exception such as the [Village Idiot](https://wiki.bloodontheclocktower.com/Village_Idiot) would need its own rule. Neither the [Baron](https://wiki.bloodontheclocktower.com/Baron) nor the Sentinel grants one.

### 1.2 Setup steps the app walks through

1. Pick the script (Trouble Brewing).
2. Enter player names **clockwise**. Seat 1 sits at 12 o'clock, and seats increase clockwise.
3. Assign each seat the character they drew from the bag.
4. **Drunk** ⚠: the Drunk never goes in the bag. The ST puts a **Townsfolk token that is not otherwise in play** in the bag instead. The player who draws it _is_ the Drunk and _thinks_ they are that Townsfolk. In the app, the ST assigns "Drunk" and also picks the believed Townsfolk. The grimoire shows both.
5. **Fortune Teller red herring** ★: if a Fortune Teller is in play, pick one **good** player. Any good player is allowed, **including the Fortune Teller themself**. It is fixed for the whole game.
   - [Fortune Teller](https://wiki.bloodontheclocktower.com/Fortune_Teller#How_to_Run). Random is an explicit Storyteller choice. In a bag it draws from the actual Townsfolk and Outsider tokens, including the Fortune Teller. It follows the role through setup. On the circle, draw from the eligible good players by current alignment. Once play begins the red herring stays with that person.
6. **Demon bluffs** ★: pick 3 **good characters not in play** (Townsfolk or Outsiders). These are only shown if there are 7+ players (see 2.2).
   - Warn (but allow) if a bluff is the Drunk's believed character. It is technically "not in play", but it will clash with the Drunk's claim.
7. **Washerwoman / Librarian / Investigator info** ★ is chosen at their night-1 step (after the Poisoner, so it's known whether they're poisoned). See section 3 for what's legal.
   - App choice (rules are silent): info that points at the info character themself is allowed but warned about.
8. Review screen: counts vs. table, Baron adjustment, Drunk's fake character not in play, red herring is good, bluffs legal, starting info legal. Errors block; warnings don't.

---

## 2. Night order

The order comes from the **official master night sheet** (`nightsheet.json`), filtered to the characters actually in play. It is never hand-written per script, so custom scripts later get correct ordering for free.

### 2.1 First night (Trouble Brewing + Trouble Brewing travellers)

| #   | Step            | Notes                                                                                                                                                                                         |
| --- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| —   | **Dusk**        | Everyone's eyes closed.                                                                                                                                                                       |
| T   | Bureaucrat*     | Traveller, only if in play.                                                                                                                                                                   |
| T   | Thief*          | Traveller, only if in play.                                                                                                                                                                   |
| 1   | **Minion Info** | **Only if 7+ players** (Travellers not counted). Wake all Minions. If there's more than one Minion, they make eye contact with each other. Show _THIS IS THE DEMON_, then point to the Demon. |
| 2   | **Demon Info**  | **Only if 7+ players.** Wake the Demon. Show _THESE ARE YOUR MINIONS_, then point to each Minion. Show _THESE CHARACTERS ARE NOT IN PLAY_ plus the 3 bluff tokens.                            |
| 3   | Poisoner        | Chooses a player.                                                                                                                                                                             |
| 4   | Washerwoman     |                                                                                                                                                                                               |
| 5   | Librarian       |                                                                                                                                                                                               |
| 6   | Investigator    |                                                                                                                                                                                               |
| 7   | Chef            |                                                                                                                                                                                               |
| 8   | Empath          |                                                                                                                                                                                               |
| 9   | Fortune Teller  |                                                                                                                                                                                               |
| 10  | Butler          |                                                                                                                                                                                               |
| 11  | Spy             | Show the Grimoire.                                                                                                                                                                            |
| —   | **Dawn**        |                                                                                                                                                                                               |

*Other travellers, if used, slot in from the master sheet too (e.g. Apprentice and Barista come before Bureaucrat).

[Evil Travellers](https://wiki.bloodontheclocktower.com/Travellers) learn only who the Demon is. Show each one separately. ⚠ The player screen must never list the other Travellers, Minions or bluffs, including on a reload. When there are several, the Storyteller sees the list before and after, can show the same private message again and confirms everyone has seen it before proceeding.

- App choice (the night sheet has no slot for it): evil Travellers present at the start are shown the Demon in an extra step straight after Demon Info.

### 2.2 Other nights

| #   | Step               | Wakes when…                                                                                                 |
| --- | ------------------ | ----------------------------------------------------------------------------------------------------------- |
| —   | **Dusk**           | Remove all POISONED (poison ends at dusk).                                                                  |
| T   | Bureaucrat / Thief | in play and alive                                                                                           |
| 1   | Poisoner           | alive                                                                                                       |
| 2   | Monk               | alive                                                                                                       |
| 3   | Scarlet Woman      | **only if she became the Demon today** (the Demon died during the day). Show _YOU ARE_, then the Imp token. |
| 4   | Imp                | alive (if the Imp chooses themself, see 4.4)                                                                |
| 5   | Ravenkeeper        | **only if they died tonight** (dead players otherwise never wake)                                           |
| 6   | Empath             | alive                                                                                                       |
| 7   | Fortune Teller     | alive                                                                                                       |
| 8   | Undertaker         | alive **and** a player died by execution today                                                              |
| 9   | Butler             | alive                                                                                                       |
| 10  | Spy                | alive                                                                                                       |
| —   | **Dawn**           | Remove SAFE (Monk). Announce who died (never the cause).                                                    |

### 2.3 General waking rules ⚠

- **Dead players don't wake**, except the Ravenkeeper on the night they die.
- **The Drunk wakes as their believed Townsfolk**, in that Townsfolk's slot.
- Poisoned or drunk players **still wake** and are run exactly as normal. Their ability just doesn't work, and their info may be false ★.
- "Night\*" means every night except the first.
- **What the players know at night** ⚠: who died in the night is only declared at dawn (wiki, Professor: "At dawn, after declaring which players died"). So a player holding the phone at night sees the circle as it was at dusk: tonight's deaths (and anyone back to life) don't show until dawn, and their own picks go by that too. They do know about themself (the Ravenkeeper knows they died). The Spy sees the real Grimoire.

---

## 3. Character rules

### Townsfolk

**Washerwoman** (night 1) ★ Show a Townsfolk token and point to 2 players: one _is_ that Townsfolk, the other is any other player.

- The Drunk is **not** a Townsfolk. They can be the "wrong" player, but not the Townsfolk they believe they are.
- The Spy may register as a Townsfolk ★, so it can be the "right" player.
- ⚠ The Poisoner acts **before** the Washerwoman on night 1, which is why her info is chosen at her step: by then you know whether she was poisoned.

**Librarian** (night 1) ★ Show an Outsider token plus 2 players, or a **"0"** if no Outsiders are in play.

- If the Drunk is the right player, the token shown is **the Drunk**, not their believed Townsfolk.
- The Spy may register as an Outsider ★.

**Investigator** (night 1) ★ Show a Minion token plus 2 players.

- The Recluse may register as a specific Minion ★.

**Chef** (night 1) Count the pairs of evil players sitting next to each other. The circle wraps around.

- 2 evil in a row = 1 pair; 3 in a row = 2 pairs; 4 in a row = 3 pairs. ⚠
- Evil Travellers count if they joined before the Chef acts. The Recluse may count as evil, and the Spy may count as good ★.

**Empath** (each night) How many of the Empath's **two nearest alive neighbours** are evil (0–2).

- Skip over dead players to the nearest alive player in each direction. ⚠
- Travellers count. The Spy may count as good and the Recluse as evil ★.

**Fortune Teller** (each night) Chooses any 2 players (alive or dead, may include themself). Answer "yes" if either is the Demon **or the red herring**.

- The Recluse may register as the Demon ★. This is separate from the red herring.
- ⚠ A dead Demon still counts: a dead former Imp (after a starpass) gives a "yes". (Wiki example: "an alive Butler and a dead Imp" → yes.)

**Undertaker** (each night\*) If a player **died by execution** today, show their character token.

- Executed Drunk: show **the Drunk** token. Spy and Recluse register ★.
- No execution death means no info. An exile is **not** an execution. A Virgin-triggered execution **does** count.
- Executing an already-dead player isn't a death, so there's no info.

**Monk** (each night\*) Chooses a player (not themself), who is safe from the Demon tonight.

- Protects against the Imp's kill. If the Imp chooses themself while Monk-protected, there's **no death and no starpass**. ⚠
- If the Mayor is protected, the bounce never triggers.
- A poisoned or drunk Monk protects nobody.

**Ravenkeeper** If they die **at night** (Imp kill or Mayor bounce), they wake that night, choose any player (the app allows themself: "any player"), and see that player's character.

- Shows the target's registration: the Drunk shows as Drunk; Spy and Recluse register ★.
- Poisoned or drunk: info may be false ★. Execution doesn't trigger it.

**Virgin** The **first time** they are nominated, if the nominator is a **Townsfolk**, the nominator is executed immediately and the day ends.

- The ability is used up after the first nomination **whatever happens**: non-Townsfolk nominator, Virgin poisoned or drunk. ⚠
- ⚠ If a [Witch](https://wiki.bloodontheclocktower.com/Witch) kills a Townsfolk for nominating a [Virgin](https://wiki.bloodontheclocktower.com/Virgin), the nomination still counts. If the Storyteller resolved the curse first, the execution cannot cause a second death. If the Virgin executed them first, record the execution death. Only the latter feeds the Undertaker. See [timing examples](https://botc.me/interaction/witch/%21execution). On sheets without recorded nominations, accept the Witch victim only when recording the nomination that killed them.
- The Drunk is not a Townsfolk, so nothing happens. The Spy may register as a Townsfolk ★.
- A nomination by a dead player doesn't count, and the ability isn't used up.

**Slayer** Once per game, by day, publicly chooses a player. If they're the Demon, they die.

- Used up **even if it fails** or the Slayer is poisoned or drunk.
- The Recluse may register as the Demon and die ★. If the Imp dies, check the Scarlet Woman (4.5).

**Soldier** Safe from the Demon (only while sober and healthy).

- ⚠ The [Soldier](https://wiki.bloodontheclocktower.com/Soldier#Examples) and the [Monk's target](https://wiki.bloodontheclocktower.com/Monk#Examples) are safe from harmful Demon effects, including poison. Non-Demon effects such as the Poisoner still work. A dead Soldier needs a restored ability. A Monk protects only while their ability works and only for that night.
- An ongoing No Dashii or Vigormortis poison stays aimed at the same neighbour but is ineffective during protection. Never move it past a protected neighbour. A [Pukka](https://wiki.bloodontheclocktower.com/Pukka) cannot start a poison on someone safe. Protection against a later attack saves the previous victim and that poison clears. See [Soldier interactions](https://botc.me/character/soldier) and [Pukka interactions](https://botc.me/character/pukka).
- A [Monk-protected Townsfolk](https://botc.me/interaction/vortox/monk) is free of the Vortox's false clue requirement, even if some independent impairment still makes their clue discretionary. The execution requirement at dusk is unchanged.

**Mayor**

- If exactly **3 players are alive** (Travellers **do** count here) and **no execution** happens today, the Mayor's team wins. A failed or tied vote counts as "no execution". Executing a dead player **is** an execution.
- ★ If a working [Mayor](https://wiki.bloodontheclocktower.com/Mayor) would die at night, ask the Storyteller whether to let that happen or pass the attack on. This includes [Harlot](https://wiki.bloodontheclocktower.com/Harlot), Gossip and Godfather deaths. The [Assassin](https://wiki.bloodontheclocktower.com/Assassin) bypasses the ability. A drunk or poisoned Mayor has neither effect.
- ⚠ Keep the source of the attack. Only Demon attacks are stopped by a Soldier or Monk. Check the replacement’s protection, then follow the [Fang Gu](https://wiki.bloodontheclocktower.com/Fang_Gu) jump or the [Vigormortis](https://wiki.bloodontheclocktower.com/Vigormortis) Minion effect against the actual target. With several Mayors, ask each at most once per attack. If it goes back to one who already redirected it, resolve it there (app convention to prevent loops). A Harlot who already died in that chain cannot die again.
  - App choice (rules are silent): the ST may also pick the Imp. That's an ordinary Demon death (Scarlet Woman check, otherwise good wins), not a starpass, because the Imp didn't choose themself.
- ⚠ Count people who register as living for the [Mayor](https://wiki.bloodontheclocktower.com/Mayor). A [Zombuul](https://wiki.bloodontheclocktower.com/Zombuul) who appears dead is excluded here but remains alive for evil’s two-player win. With three visible survivors plus that Demon, skipping execution can win for the Mayor. With two visible survivors plus that Demon it cannot. See also the [interaction notes](https://botc.me/character/zombuul).
- An exile doesn't stop the Mayor's win. (Wiki example: 5 alive including 2 Travellers, both exiled, tied vote: good wins.)

### Outsiders

**Butler** (each night) Chooses a Master (not themself, can be dead). Tomorrow the Butler may only vote if the Master votes. The app records and reminds; it doesn't police votes.

**Drunk** See setup (1.2). The ST runs them as their believed Townsfolk. Their ability never works, and their info is ★. They register as **Drunk** (an Outsider) to every ability.

For [Klutz](https://wiki.bloodontheclocktower.com/Klutz) choices involving these characters, see the [Sects & Violets ruling](RULES_SECTS_AND_VIOLETS.md). ★ A [Revolutionary](https://wiki.bloodontheclocktower.com/Revolutionary) can also spend the pair's single false alignment on the chosen player for a [Klutz](https://wiki.bloodontheclocktower.com/Klutz) or [Moonchild](https://wiki.bloodontheclocktower.com/Moonchild) check. If the target can already count either way through their own ability, no Revolutionary use is needed. Registration affects the target check only. A loss applies to the actual team of the Klutz.

**Recluse** Might register as evil, and as a Minion or Demon, **even if dead** ★. This is decided fresh every time.

**Saint** ⚠ [The Saint](https://wiki.bloodontheclocktower.com/Saint) loses for their own team on a real execution death while sober and healthy. Impairment stops that ability. It does not stop the ordinary two-player win, so executing a poisoned Saint can still leave evil the winner.

### Minions

**Poisoner** (each night) Chooses any player (including themself or an evil player), who is poisoned tonight and tomorrow day.

- Poison ends at the **next dusk**, ⚠ or **immediately if the Poisoner loses their ability**: dies, becomes the Imp, or is otherwise no longer the Poisoner.

**Spy** (each night) Sees the Grimoire. Might register as good, and as a Townsfolk or Outsider, even if dead ★.

The [Spy](https://wiki.bloodontheclocktower.com/Spy) sees the same role tokens and reminders as the Storyteller. Show the current effects, including [poison until dusk](https://wiki.bloodontheclocktower.com/Poisoner) and [Monk protection until dawn from night two](https://wiki.bloodontheclocktower.com/Monk), and whether a Slayer shot or Virgin nomination is still available. Keep each recorded [Washerwoman](https://wiki.bloodontheclocktower.com/Washerwoman), [Librarian](https://wiki.bloodontheclocktower.com/Librarian) or [Investigator](https://wiki.bloodontheclocktower.com/Investigator) pair marked on both seats while the clue remains on the grimoire. A zero has no pair. The app does not decide which player registered as the shown character.

**Scarlet Woman** If **5 or more players are alive** (Travellers **not** counted, counted **immediately before** the Demon died) and the Demon dies, she becomes the Imp **immediately**.

- If it happened by day, she's told at her night step. If it happened at night (a starpass), she's told at the Imp step.
- With fewer than 5 alive, the Demon's death means **good wins**.

**Baron** Setup only: +2 Outsiders.

### Demon

**Imp** (each night\*) Chooses a player, who dies. The Imp doesn't act on night 1.

- **Blocked by**: Monk protection, a sober and healthy Soldier, the Imp being poisoned (or, for the Mayor, the ★ bounce).
- Choosing a dead player does nothing.
- **Starpass** ⚠: if the Imp kills themself, an **alive Minion becomes the Imp**. The ST picks which ★, **except** that the Scarlet Woman must take it if her ability applies (4.5). The new Imp is woken and told (_YOU ARE_, then the Imp token) but doesn't kill that night. If there's no alive Minion, the Demon is dead and good wins.

### Travellers (Trouble Brewing set)

| Traveller  | Ability                                                                                                    | Wakes?           |
| ---------- | ---------------------------------------------------------------------------------------------------------- | ---------------- |
| Scapegoat  | If a player of your alignment is executed, you might be executed instead ★.                                | No               |
| Gunslinger | Each day, after the 1st vote is tallied, may choose a player who voted, who dies (not an execution).       | No               |
| Beggar     | Must be given a vote token to vote. Learns the alignment of dead players who give theirs. Sober & healthy. | No               |
| Bureaucrat | Each night, chooses a player (not self) whose vote counts as 3 tomorrow.                                   | Yes, every night |
| Thief      | Each night, chooses a player (not self) whose vote counts negatively tomorrow.                             | Yes, every night |

**Traveller rules**

- They can join or leave at any time and are seated into the circle. The ST chooses their alignment ★ and tells them privately. **Evil Travellers learn who the Demon is.**
- **Who gets one**: the player chooses to be a Traveller, and which. They're for someone who arrives late, or who has to leave early: a game can carry on when a Traveller leaves, but not when its Demon does (wiki, Travellers). With more than 15 people, the rest have to be Travellers. The app asks who each one's for ★.
- **A Traveller for someone at random** (it goes in the bag, and whoever draws it plays it) is a **house rule** the user's group plays with. The official rules don't mention it.
- **Everyone's told** which player is which Traveller, and what they do, but never which side they're on (wiki, Travellers). The app reminds the ST, and tells the player on their own screen.
- They don't count for: setup counts, the Scarlet Woman's 5-alive check, or evil's "2 alive" win.
- They **do** count for: the Mayor's 3-alive win, and Chef/Empath neighbours.
- [Traveller departures and exile calls](https://wiki.bloodontheclocktower.com/Travellers). A Traveller leaving vacates the seat, even if already dead. Keep the earlier votes, game credit and history. Leaving causes no new death. A Traveller who stays after exile remains seated and dead with the usual ghost vote.
- Call for exile once per Traveller per day, including failed calls and survival. At least half of everyone present must support it, rounded up. The dead count and can support for free. Ignore voting restrictions and weights. Record the result separately from nominations.
- They are removed by **exile**, and an exiled Traveller dies (Glossary: exile is "the group decision to kill a Traveller"). Exile is not an execution: any number per day is allowed, abilities about executions don't affect it, and it doesn't trigger the Undertaker, Saint or Virgin. An ability that means they can't die still stops it: a good Apprentice with the Fool's ability survives their first exile (wiki, Apprentice: Examples), and so does a funny Deviant.
- Travellers can't be executed: an execution is "the group decision to kill a player other than a Traveller" (Glossary). At most one execution a day.
- Scapegoat ★ ⚠: when a player of the Scapegoat's alignment is executed, the app asks whether the Scapegoat is executed instead. The alignment they register as counts (wiki, Scapegoat: the Spy example), so it's asked for a Spy with a good Scapegoat, or a Recluse with an evil one.
- Gunslinger ⚠: one moment a day, straight after the day's first vote is tallied, and only a player who voted in it. Whether they shoot or not, that's it for the day: the wiki's How to Run says that either way they can't kill anyone else that day, and an example has them unable to shoot because it's "not the first vote for execution today". Calling for a Traveller's exile isn't a nomination, so it doesn't count. A shot that does nothing (drunk, poisoned, or the target already dead) still uses it up. In the app:
  - Where nominations are recorded (S&V), it's offered once the first nomination has votes, until the next nomination starts, and only those who voted can be picked.
  - Elsewhere the app doesn't see votes, so the note says it's now or never, and any player can be picked, with a reminder that it must be someone who voted. It goes once they shoot, once someone is executed (the first vote is long gone by then), or when the Storyteller taps "Didn't shoot".
  - The Barista's "works twice" gives two shots at that moment.
- [Beggar](https://wiki.bloodontheclocktower.com/Beggar). Always sober and healthy. Take only voluntary gifts from dead players with a token, privately giving the donor's registered alignment. One token per vote, even with multiple gifts. On death discard gifts and give the usual ghost vote. The Storyteller records spending by hand where the script doesn't track votes.
- **Mid-count timing across scripts** ⚠ [Travellers](https://wiki.bloodontheclocktower.com/Travellers) may join or leave during play. The [execution minimum](https://wiki.bloodontheclocktower.com/Glossary) uses the living circle, with a [Voudon exception](https://wiki.bloodontheclocktower.com/Voudon). The wiki does not specify a cutoff halfway around the circle. **App ruling** — the first recorded hand fixes the voters present, apparent life, minimum and Voudon rule for that count. Include changes before it, including a cursed nominator dying. A later arrival gets a seat immediately and votes from the next nomination. Keep a departed voter’s recorded hand. An edit, even after clearing every hand or reloading, keeps the same round. A corrected hand keeps its original weight. Dead votes under Voudon stay free. Exile support is separate. Older logs retain their per-hand calculations.
- [Bureaucrat](https://wiki.bloodontheclocktower.com/Bureaucrat) and [Thief](https://wiki.bloodontheclocktower.com/Thief). Count each hand at the weight in effect when raised. A later loss of ability changes future votes and leaves completed tallies intact. Show every marked voter after a double turn.
- [Scapegoat](https://wiki.bloodontheclocktower.com/Scapegoat). Offer the same-side replacement for an immediate [Virgin](https://wiki.bloodontheclocktower.com/Virgin) execution too.
- Bureaucrat and Thief ⚠: where votes are recorded, the Bureaucrat's chosen player's vote counts as 3, the Thief's as negative, and both on the same player as -3 (wiki, Bureaucrat and Thief), while the Traveller's ability works. While hands go up the count shows hands, so it doesn't show whose vote counts differently, and the votes once they're all in.

Other Travellers available on every script

- [Cacklejack](https://wiki.bloodontheclocktower.com/Cacklejack#How_to_Run) ⚠: no change on night 1. Each day, publicly or privately, the Cacklejack chooses a player. Mark “Not Me” through that night only. This only excludes them from that Cacklejack's change. If no mark is recorded, ask who was chosen by day at the night step. The wiki requires a daytime choice and doesn't specify a missed-choice procedure. For recovery, the Storyteller can explicitly report no choice and make the change without an exclusion. Never invent a pick.
  - At the official Cacklejack slot, leave the Cacklejack asleep. If the ability works, ★ choose someone else (alive or dead, either team), then a different character, even one in play. Follow the usual [Traveller restriction](https://wiki.bloodontheclocktower.com/Travellers) so Travellers change into Travellers and everyone else into a character on the script. Alignment stays the same. Show the affected player their new token privately (the believed token for a Drunk or Lunatic) before running their fresh ability, including starting information that night. A change can remove the last Demon.
  - ★ If the [Cacklejack](https://wiki.bloodontheclocktower.com/Cacklejack) changes a Townsfolk into the [Drunk](https://wiki.bloodontheclocktower.com/Drunk), choosing the same apparent token quietly preserves that belief. Skip the reveal and any second starting clue. A different token still gets the usual pretend introduction. See [community guidance on the Drunk](https://cfailde.github.io/BotC-guide/BotC%20Guide.html).
- [Gangster](https://wiki.bloodontheclocktower.com/Gangster): once a day, one living neighbour must agree for the other to die. Skip the dead in each direction. If both agree, the Gangster picks. Protection doesn't give another attempt. Neither does asking both neighbours and getting two refusals. Recheck neighbours after deaths and seat swaps.
- [Gnome](https://wiki.bloodontheclocktower.com/Gnome#How_to_Run) ⚠. Before night one or as soon as the Gnome joins by day, ★ choose someone else who registers as the same alignment, announce the pair without saying their team and mark Amigo. Apply the usual [Spy](https://wiki.bloodontheclocktower.com/Spy) and [Recluse](https://wiki.bloodontheclocktower.com/Recluse) registration choices. A new Gnome made at night is announced at dawn. Later alignment changes leave the pairing intact.
  - When the amigo is nominated, the Gnome must speak up on their own before voting starts to kill the nominator. Apply normal protection and death effects. The nomination and vote continue unless the game ends. This can happen again on later nominations. Where nominations are recorded, use the actual nominator. Elsewhere the Storyteller identifies them. Under a working Bishop the Storyteller nominates, so the recorded Bishop is never killed as a stand-in.

---

### Fabled and Loric (Storyteller characters)

**[Knaves](https://wiki.bloodontheclocktower.com/Knaves)** (all scripts). Before dealing, record two different non-playing Storytellers. ★ Agree privately which one lies. At each ability clue, including daytime visits, the recipient picks one of them again and only that person answers. A sober Empath with one evil neighbour gets 1 from the truthful Storyteller, 0 or 2 from the liar. Either can give arbitrary information to a drunk or poisoned player. Rules, public announcements, actual character changes and starting evil information stay accurate. At dusk, if both agree, they can secretly trade jobs once. No switch is required.

The wiki leaves some combined abilities open. In this app, a compulsory truth or falsehood takes priority, and the lying Savant answer breaks the usual pair by making both statements true or both false. For a shared reveal or a whole grimoire, coordinate separate answers in person if a false version is needed. The recipient can point silently while the hosts share a phone. Both Storytellers get full credit in their personal stats, with the shared game counted once in group totals.

**[Djinn](https://wiki.bloodontheclocktower.com/Djinn#How_to_Run)** covers the specific exceptions printed for pairs on the character sheet. Use the official [pair list](https://github.com/ThePandemoniumInstitute/botc-release/tree/main/resources/data) bundled with the app. When a pair appears on the sheet, announce both names and its rule even if neither character was drawn. The same text can describe several different pairs. With no matching pair there is nothing to announce. The sheet controls this even when a saved game or bag contains a legacy Djinn selection. All three individual editions have no jinxes. Mixing their characters can produce seven.

- [Recluse and Sage](https://wiki.bloodontheclocktower.com/Sage) ★ After a Demon kill, the Recluse may count as the Demon in the pair shown to the Sage.
- [Mathematician](https://wiki.bloodontheclocktower.com/Mathematician) ★ The Chambermaid counts the Mathematician due to wake later. Consider a Drunk whose apparent ability gave a false answer or failed and a Lunatic whose attack differed from the Demon's. Count each affected player once.
- [Pit-Hag and Goon](https://wiki.bloodontheclocktower.com/Goon) An evil player made into the Goon by the Pit-Hag cannot turn good through the Goon ability. The first chooser still gets drunk.
- [Scarlet Woman and Fang Gu](https://wiki.bloodontheclocktower.com/Scarlet_Woman) A successful jump already supplies a new Demon. The Scarlet Woman stays a Minion.
- [Mastermind and Vigormortis](https://wiki.bloodontheclocktower.com/Mastermind) A Mastermind with a retained ability keeps it on the Vigormortis’s death. Executing that last Demon can therefore trigger the extra day.

[Storm Catcher](https://wiki.bloodontheclocktower.com/Storm_Catcher) ⚠ ★ Name one Townsfolk or Outsider on the public script, including any Bootlegger additions. The choice is independent of the deal, survives Random and can be absent. Announce only the character. At the official first-night slot, wake each evil player individually, including evil Travellers and in small games without introductions. Show the named character and point to its holder, or say it is absent. The app takes the recipients at first dusk and gives no new briefings after changes. Use actual characters, including all Pope copies. A Drunk’s pretend character and a borrowed ability do not count. Protection follows the character through changes. Drunkenness or poisoning of the holder does not turn off this Loric.

Prevent non-execution deaths before redirects, death triggers and the [Fang Gu](https://wiki.bloodontheclocktower.com/Fang_Gu) jump. Execution is resolved normally, including independent survival abilities. Leaving the table is separate. The [Assassin](https://wiki.bloodontheclocktower.com/Assassin) says it kills even through protection, whereas Storm Catcher says only execution can kill. Neither page specifically resolves their clash. ★ Ask the Storyteller which takes priority on that attack. The Assassin spends the ability either way.

Before night one, name every [Fabled](https://wiki.bloodontheclocktower.com/Fabled) and [Loric](https://wiki.bloodontheclocktower.com/Loric) in play and explain the public rules. Use the current game, including choices from a prepared bag. The read-aloud text follows the official abilities in `src/data/official/roles.json`. Only announce public details such as the [Angel](https://wiki.bloodontheclocktower.com/Angel)'s protected players and the [Storm Catcher](https://wiki.bloodontheclocktower.com/Storm_Catcher)'s chosen character. Never identify the Storm Catcher's target player or say whether that character is in play. For the [Djinn](https://wiki.bloodontheclocktower.com/Djinn), read the special rules for every jinxed pair on the public script (from `src/data/official/jinxes.json`), regardless of the deal.

**[Duchess](https://wiki.bloodontheclocktower.com/Duchess#How_to_Run)** ★ Announce her at setup and announce any removal. Each day the players decide who volunteers. A show of hands or simply telling the Storyteller works. They can revise the group before dusk. With fewer or more than three volunteers there is no visit. Never accept just the first three or fill an empty spot yourself.

- Any player can volunteer, including a [Traveller](https://wiki.bloodontheclocktower.com/Travellers) or someone [dead](https://wiki.bloodontheclocktower.com/States). Keep the visitor if executed or killed. The app treats actually leaving the game separately. Ask the group to agree again if a volunteer leaves before dusk. A departure cannot silently turn four into a valid three.
- At the Duchess slot on the following night (first possible on night two), count all three, including the listener. ★ Decide any [Spy](https://wiki.bloodontheclocktower.com/Spy) or [Recluse](https://wiki.bloodontheclocktower.com/Recluse) registration once for the group, even if dead. Drunk or poisoned players lose those registration options. ★ Pick one visitor to receive a different number in the range 0–3. The other two get the count. Wake separately, show the Duchess and the number, then put each to sleep. If someone leaves during delivery, keep the agreed numbers for the remaining visitors.
- This is [Fabled](https://wiki.bloodontheclocktower.com/Fabled) information. Drunkenness, poisoning and the [Vortox](https://wiki.bloodontheclocktower.com/Vortox) do not add wrong numbers. Run each visitor’s own ability independently. A visit alone does not count for the [Chambermaid](https://wiki.bloodontheclocktower.com/Chambermaid). Start fresh each day.

**[Fibbin](https://wiki.bloodontheclocktower.com/Fibbin#How_to_Run)** ★ At most once per game, the Storyteller can change one good player's ability information. It can go unused. Give the incorrect clue privately and put the Fibbin's No Ability token by the recipient. Their actual ability keeps working. The Fibbin's single use stays spent if the recipient changes character or is resurrected. For example, keep the Grandmother's real grandchild but give the wrong character, or give the Savant two true or two false statements. A Monk's protection cannot be changed this way.

The app offers this when an answer would otherwise follow the normal rules. Already arbitrary information needs no use. Respect compulsory [Vortox](https://wiki.bloodontheclocktower.com/Vortox) falsehood and [Barista](https://wiki.bloodontheclocktower.com/Barista) truth. Record the mark with the answer, skip it on cancellation or a skipped step, and preserve it across deaths, departures and removing or re-adding the Fabled. Include the recipient among cases for the Mathematician to consider since dawn.

**Choosing [Fabled](https://wiki.bloodontheclocktower.com/Fabled#How_To_Run) and [Loric](https://wiki.bloodontheclocktower.com/Loric#How_To_Run)** on every script. The official Loric instructions require announcing Loric at the start. Offer them in setup and prepared bags. A saved game can still include a Loric added later. The automatic Djinn and the setup rule for Deus ex Fiasco still apply.

- During discussion, nominations and in the private night grimoire, offer only the four Fabled whose instructions allow a later announcement. [Fiddler](https://wiki.bloodontheclocktower.com/Fiddler) needs a Demon and an opponent. [Doomsayer](https://wiki.bloodontheclocktower.com/Doomsayer) calls need four or more living players and an unused caller, and happen by day. [Hell’s Librarian](https://wiki.bloodontheclocktower.com/Hell%27s_Librarian) can help at any time. [Ferryman](https://wiki.bloodontheclocktower.com/Ferryman) can be announced in advance, but returns votes only once. The app filters new choices as eligibility changes. Earlier games remain readable.
- All [Loric](https://wiki.bloodontheclocktower.com/Loric#How_To_Run), including [Gardener](https://wiki.bloodontheclocktower.com/Gardener), belong at setup. The other manual Fabled have opening instructions too, including [Buddhist](https://wiki.bloodontheclocktower.com/Buddhist), [Angel](https://wiki.bloodontheclocktower.com/Angel), [Duchess](https://wiki.bloodontheclocktower.com/Duchess), [Fibbin](https://wiki.bloodontheclocktower.com/Fibbin), [Spirit of Ivory](https://wiki.bloodontheclocktower.com/Spirit_of_Ivory), [Sentinel](https://wiki.bloodontheclocktower.com/Sentinel), [Toymaker](https://wiki.bloodontheclocktower.com/Toymaker), [Revolutionary](https://wiki.bloodontheclocktower.com/Revolutionary) and [Deus ex Fiasco](https://wiki.bloodontheclocktower.com/Deus_ex_Fiasco). Angel, Buddhist and Duchess explicitly allow an announced removal. The app keeps a started set of Duchess visits together until the last visitor has received their answer.
- ★ Announce each addition or removal to everyone. Reuse the opening explanation for each new rule. Give the Storyteller the next action separately. Confirm together after reading, so backing out never spends an ability or clears reminders. Announcing the Fiddler does not call the contest. Announcing the Ferryman does not declare the final day.

**[Deus ex Fiasco](https://wiki.bloodontheclocktower.com/Deus_ex_Fiasco#How_to_Run)** must be announced at the start. It cannot be introduced during play. At least once before the game ends, the Storyteller must make a mistake, put it right, and tell everyone it was fixed. An accident counts. If needed, create a small, reversible mistake deliberately. Keep the details and intent private, explaining a correction to the affected player as needed. Correct and acknowledge every further mistake too. Information given correctly under another rule (drunkenness, poisoning or the Vortox) is not a mistake.

The private reminder covers discussion, nominations and night information. A correction can be queued for public acknowledgement at dawn. Hiding the reminder affects only this game and leaves the Fabled in play. The Storyteller decides what counts and how to put it right. Answer suggestions and restrictions stay unchanged.

**[Angel](https://wiki.bloodontheclocktower.com/Angel#How_to_Run)** applies on every script. Choose consenting newcomers by person once seated, then announce who is protected. A real death (including by execution) can prompt a consequence for the one player most responsible. ★ The Storyteller decides who, whether, what and when. Prefer a light, short effect. The official examples include missing an attack or losing voting rights for a day. Redirecting an attack or limiting speech are optional table ideas. Notes are reminders and never apply a penalty automatically. Correcting a mistaken death cancels its reminder. A resurrection is a new life.

For an attack reminder the Storyteller can stop one attack, redirect it to a living Minion, or resolve it normally. Stopping or redirecting clears that reminder on confirmation. Resolve normal protections and death effects for the new target. Keep the Demon's original choice for abilities triggered by choosing someone.

**[Hindu](https://wiki.bloodontheclocktower.com/Hindu#How_to_Run)** applies across scripts. Count actual deaths one at a time in resolution order, including executions, exiles and deaths caused by other abilities. A departure, a prevented death or the Zombuul only seeming to die uses no place. If play continues, ★ choose an unused [recommended Traveller](https://wiki.bloodontheclocktower.com/Travellers) for each of the first four deaths immediately. Keep the same player, seat and actual alignment. They are alive, have no dead vote to spend and no longer count toward the two-player evil win. Normal Traveller voting rules apply. Further deaths after the four give the usual dead vote. The old character is gone (the wiki’s Sweetheart example), but the death and the character that died still matter to the Undertaker and Godfather. A [Vigormortis](https://wiki.bloodontheclocktower.com/Vigormortis) victim who becomes a Traveller loses the Minion ability and no longer poisons a Townsfolk neighbour.

Announce everyone's new Traveller and ability. Keep alignment and the old character secret. Tell a new evil Traveller who the Demon is privately. The [night sequence](https://wiki.bloodontheclocktower.com/Rules_Explanation) keeps public death news until dawn, so make night choices privately at once, then announce at dawn. A new Apprentice gains their ability on arrival. Don't replay an earlier night turn. God of Ug only needs the opening explanation, including passing the hat and the double vote ([source](https://wiki.bloodontheclocktower.com/God_of_Ug)).

By default an early Demon death ends the game for good, including a self-kill. The wiki's optional rule can be announced instead before night one. ★ Choose a living Minion to take over as the dying Demon. Without one, good wins. Where the wiki leaves a choice, the app counts the first four actual deaths, including a Traveller dying again. If all five tokens are occupied offer the remaining unused Travellers. The explicit Hindu Demon rule takes priority over ordinary succession so a single death never creates two successors.

**[Bootlegger](https://wiki.bloodontheclocktower.com/Bootlegger#How_to_Run)** on every script. Homebrew means an unofficial character or rule. ★ Explain exactly what changes before play. The Storyteller handles the effects of free-text rules. Save reusable wording only in the current location. Each game and prepared bag keeps its own selected wording.

The [official Script Tool](https://wiki.bloodontheclocktower.com/Script_Tool) calls a mix of published characters a custom script. As a convenience, Bootlegger also offers a temporary supplement of characters from other playable scripts. Keep all base characters. Announce each addition and its ability, even if left out of the bag. The public list controls jinxes, possible claims and character choices. Only the private bag controls the deal. For example, adding the [Sage](https://wiki.bloodontheclocktower.com/Sage) to Trouble Brewing makes a possible Townsfolk or bluff. If dealt, resolve the Sage normally when killed by the Demon. The Recluse and Sage rule is public in either case. Never indicate which additions were drawn.

**[Gardener](https://wiki.bloodontheclocktower.com/Gardener#How_to_Run)** on every script. ★ The Storyteller assigns the characters in a legal setup. Seat everyone, then drag tokens to choose who plays each character. Tell the group the Storyteller assigned the roles. Reveal the assigned tokens privately in physical seat order, clockwise from the Storyteller, or tell each player in person. The Drunk sees their Townsfolk and the Lunatic sees their Demon. Keep Traveller alignments private. A Revolutionary pair still needs matching actual teams. Both are already assigned, so the reveal follows the seats. The phone never draws again, offers a re-roll or applies individual draw preferences during this reveal.

**[Revolutionary](https://wiki.bloodontheclocktower.com/Revolutionary#How_to_Run)** on every script. Before the deal, get both players’ consent, seat them next to one another and publicly identify the pair. Announce that they share a team. Keep which team private. One draws, then ★ give the other a remaining token of the same alignment before the rest draw. Either team is possible. The [publisher’s accessibility guide](https://bloodontheclocktower.com/pages/accessibility-revolutionary) allows waking both for support. They can share roles, see one another’s clues and make decisions together if they wish. Each uses their own ability and votes separately. The app supports one pair, following the standard example and the [community ruling on multiple pairs](https://cfailde.github.io/BotC-guide/BotC%20Guide.html#:~:text=Can%20there%20be%20more%20than%20one%20Revolutionary%20pair%20in%20play).

- ★ Ask for a private draw choice after the pair consents. Random follows the first eligible token, with the usual distribution of the remaining tokens. Good and Evil are the owner’s house rule to restrict both draws to one alignment. Use the real alignment, including for the Drunk and Lunatic. Keep the choice through re-rolls, even if an older seat preference differs. A replacement pair needs a new choice. A completed deal from an older version needs no new choice.

- ★ The official procedure has the Storyteller choose the matching token. For a phone deal the owner also wants Random for the second character. Ask separately from the team choice. Draw uniformly from the remaining eligible tokens on the first partner’s actual team. With Pass it on, go straight to the second player. A manual pick needs the Storyteller to take the phone back first.
- ★ Before night one ask both players privately how they want to wake. Together means waking both for support whenever either wakes. Separately follows the usual night order. Let the Storyteller change this agreement later. Keep it off player screens and out of the announcement. The [Chambermaid](https://wiki.bloodontheclocktower.com/Chambermaid#Summary) counts only players who woke for their own ability. An Empath and a Soldier who woke solely to help give a count of one.
- For the phone deal, keep reserved Traveller tokens with their owners. Require Traveller alignments first. Restrict draws and house re-rolls to those leaving a legal match. With a physical bag, check the pair’s actual alignment and seats before starting. A game saved before pairing was supported can record its already announced pair.
- ★ Once between the pair, one partner may register as a different character, alignment or both for a single interaction. Their actual ability and team stay intact. For example, a Monk who died by execution can appear to the [Undertaker](https://wiki.bloodontheclocktower.com/Undertaker) as a Chef. Surviving execution gives no such check. The Empath can count a good partner as evil. The Slayer and Virgin can check a different character type. Use the private grimoire for checks resolved at the table. Spending the use survives deaths and changes of character.
- ★ If an ability would change one partner’s real alignment, it can fail entirely or change both alignments together. Handle the Goon, Snake Charmer and Fang Gu this way. Account for simultaneous exchanges before applying the Spirit of Ivory limit. This choice is independent of registration.
- The [Matron](https://wiki.bloodontheclocktower.com/Matron#How_to_Run) moves reminders with people. Neither entry specifically addresses two separated Revolutionaries. The app keeps the original partnership through swaps and flags a separation privately so the Storyteller can check that support is still possible. No replacement inherits membership from a seat.

**[Fiddler](https://wiki.bloodontheclocktower.com/Fiddler#How_to_Run)** works on every script. ★ The Storyteller can announce it at any time and set a deadline. Play carries on until the Storyteller calls the contest, for example when time runs out or the game stalls. This can happen during discussion, nominations or any night, including night one. All ordinary abilities then stop.

- Put everyone to sleep. Wake the Demon to choose a player on the opposite team, using actual alignments. A good Demon challenges an evil player. The choice can be a dead player or a Traveller. Check the teams privately after the handback. Wake everyone and name the pair without revealing which is the Demon.
- Allow a minute or two, then count a show of hands for each contestant. Everyone still at the table can vote, even Travellers and dead players who spent their token. Ignore voting abilities. This uses no dead votes and causes no nomination, execution or death. The higher count wins for that player’s team. Evil wins every tie.
- App decisions where the wiki leaves details open. Use the current living Demon after a handover. If play continues with only dead Demons, allow one still at the table. ★ The Storyteller chooses among multiple candidates. Present the pair in seat order. Both contestants are included in “all players” and may vote for themselves. The wiki calls for a vote for each contestant and leaves voting for both unspecified. The app accepts two independent counts, each capped at the number still present. With ten players, 6 and 7 are valid if the Storyteller allows votes for both. Announce how you’ll count before voting.

**[Hell’s Librarian](https://wiki.bloodontheclocktower.com/Hell%27s_Librarian#How_to_Run)** can enter play at any time on every script. Announce it when introduced, ask for quiet for a specific period and give fair warning. ★ Only the Storyteller judges an interruption and whether any consequence is appropriate. A warning can be enough. The wiki favours light consequences and allows deferring the decision.

- Use Broke silence on the private day or night grimoire. Each incident is independent. Decide later keeps a pending choice. No consequence closes it. The app makes no public requests for silence.
- Choose a suggestion or write a note. The Storyteller applies it and dismisses it when handled. Temporary silence, a single missed vote, speech restrictions and the same attack choices as Angel are optional table ideas. A note alone never changes an ability or a vote. Confirm an attack change separately and clear only that reminder.
- Death requires a separate review and confirmation. Apply ordinary protection, death abilities and win checks. A death here does not use the daily execution. A dead player can still interrupt and receive a reminder.
- App choices for timing and removal follow the person across character changes. Editing text preserves the due round. Leaving the game clears that person’s incidents. Removing the Fabled clears its remaining reminders. Undo restores them.

Remove the Angel on the final day and announce it if anyone protected is still alive. The app uses dawn with three or fewer living non-Travellers, or the Mastermind's deciding day. The Storyteller can remove it earlier. Ending protection prevents new penalties. Previously chosen reminders can still be dismissed individually.

Any of them can be added to the game; they belong to the Storyteller, never a player. Their night slots come from the official night sheet. The app applies these effects (from each character's official ability and night reminder):

- **[Spirit of Ivory](https://wiki.bloodontheclocktower.com/Spirit_of_Ivory)**. Announce the limit from the setup table (Demon plus Minions plus one). It gives nobody a new role or team at setup. Count real evil alignments, including dead players. A player turning good frees a place. Misregistration, the [Scarlet Woman](https://wiki.bloodontheclocktower.com/Scarlet_Woman) taking over and the [Snake Charmer](https://wiki.bloodontheclocktower.com/Snake_Charmer) swapping sides do not increase the total.
  - At the limit, the [Goon](https://wiki.bloodontheclocktower.com/Goon) stays good when an evil player chooses them first. The usual drunkenness still applies. Tell the Goon only if their team changes.
  - A successful [Fang Gu](https://wiki.bloodontheclocktower.com/Fang_Gu) jump to a good Outsider adds one evil player because the original Demon remains evil in death. The wiki gives the jump-first example. For the opposite order the app follows this [community ruling](https://boardgamegeek.com/thread/3293804/interaction-spirit-of-ivory-and-fang-gu). At capacity a good Outsider takes a normal attack, with protections and death effects, and the jump remains available. An already evil Outsider can still receive the jump.
  - App convention for [Travellers](https://wiki.bloodontheclocktower.com/Travellers), whose teams are assigned separately from the bag, is to leave them out of both numbers. Adding the Fabled mid-game stops future increases at or above the limit. Leave earlier decisions intact.
- **[Toymaker](https://wiki.bloodontheclocktower.com/Toymaker)**. Announce the ability at setup. Even at five or six, Minions see one another and the Demon. Separately the Demon learns their Minions and three characters out of play. Bluffs go to the Demon alone. Fill any missing bluffs before showing the card.
  - The Demon may choose no attack by phone or head shake and must pass at least once per game. Choosing a dead or protected target is still an attack. Exorcism and generic skipped steps never count.
  - Before the Demon wakes, check whether its attack could leave two non-Travellers alive. Include a lethal [Imp](https://wiki.bloodontheclocktower.com/Imp) starpass with a living Minion, even when both other players are protected. A [Grandmother](https://wiki.bloodontheclocktower.com/Grandmother) can lose her grandchild to their own Demon attack after a character change. Check her protection separately. If the pass is outstanding, keep the Demon asleep. A one-target attack normally reaches that point at three, a two-target attack at four. Include current protection and a Grandmother’s extra death.
  - App ruling where the wiki leaves the handoff open: one requirement for the game, including after a Scarlet Woman takeover or starpass. A forced night off fulfils it too. The Storyteller sees the night and reason. Never tell a replacement Demon what their predecessor chose. A voluntary pass counts as waking. A forced one does not.
- **[Zenomancer](https://wiki.bloodontheclocktower.com/Zenomancer)** allows private goals from the start or later, at different times for different players. Anyone still at the table qualifies, including dead players and Travellers. Give the goal privately by day or wake one player alone to read a note at night. The app offers this at dusk and in the private grimoire throughout play. It has no fixed slot on the night sheet and does not consume a character turn.
  - ★ The Storyteller chooses each goal, judges success and provides one true game fact privately. Drunkenness, poisoning and false character information do not change this reward. Goals may conflict or never be completed.
  - Keep one current goal per player. Drafts wait for delivery. The private Goal marker follows the person until their reward is given or the goal is retired. An achieved goal keeps a clue reminder until the Storyteller gives the clue. A player can then receive another goal.
- **[Tor](https://wiki.bloodontheclocktower.com/Tor)** applies to every script. Assign tokens directly to seats. Nobody draws, including with Gardener. Skip Minion and Demon introductions and bluffs, even with Toymaker. Run abilities as usual. Offer just the choices or information a player receives. A Washerwoman still sees a character and two names. A Fortune Teller chooses two players and receives a bare yes or no. Keep character and alignment changes private. Give the same instruction in the result of swaps, a Fang Gu jump, Imp succession, Scarlet Woman succession, and a Minion taking over for a departed Demon. With [Hindu](https://wiki.bloodontheclocktower.com/Hindu), reveal the character and alignment at death before assigning a new Traveller privately. Finish one return before revealing another death, even if both resulted from one action. Earlier saved games can have several Tor reveals before the first return. Respect those already shown.
  - Reveal a player's actual character and alignment at death, even through drunkenness or poisoning. Take them aside by day. Wake each victim alone at Tor’s place on the [official night sheet](../src/data/official/nightsheet.json) at night, before dawn if that night has no slot. Use the identity at death even after a later change. Surviving an execution, leaving or only appearing dead never triggers a reveal.
  - The wiki leaves combinations open. We keep the Spy’s own seat unlabelled and show the Twins each other’s character separately. Keep Traveller roles and teams private too, including on arrival. With Hindu, reveal the former identity before the return, then announce only that the player returned as a Traveller. These are privacy choices for this app. Players can still infer a role from what their ability does.
- **[Sentinel](https://wiki.bloodontheclocktower.com/Sentinel)**. After other setup effects, the Storyteller may keep the counts or exchange one Townsfolk for one Outsider in either direction. Tell the group the ability, keeping the choice private. Never go below zero or exceed the characters available on the sheet. With nine players, [Trouble Brewing](https://wiki.bloodontheclocktower.com/Trouble_Brewing) starts at five Townsfolk and two Outsiders. The Baron changes that to three and four. Sentinel −1 makes it four and three. Sentinel +1 would need five different Outsiders, so it is unavailable. The Drunk counts as one Outsider even though a Townsfolk token goes in the bag.
- **[Doomsayer](https://wiki.bloodontheclocktower.com/Doomsayer)** ★ Announce its addition. During either part of the day with at least four living players, each living player can publicly call once per game. Count [Travellers](https://wiki.bloodontheclocktower.com/Travellers), but exclude a [Zombuul](https://wiki.bloodontheclocktower.com/Zombuul) registering as dead. The Storyteller chooses a living player on the caller’s side, including the caller. Use current alignments and ask about registration for a working [Spy](https://wiki.bloodontheclocktower.com/Spy) or [Recluse](https://wiki.bloodontheclocktower.com/Recluse) on either side of the choice. The call belongs to the [Fabled](https://wiki.bloodontheclocktower.com/Fabled). Resolve an ordinary daytime death with protection and succession, leaving the execution available. The caller spends their use even if protection saves the target (e.g. the [Fool](https://wiki.bloodontheclocktower.com/Fool)). Keep the use through character changes, resurrection and removal of the Doomsayer. Stop offering calls under four alive and recheck if the count changes.
- **[Ferryman](https://wiki.bloodontheclocktower.com/Ferryman#How_to_Run)** ★ The Storyteller identifies the likely final day. Prompt at dawn after deaths and resurrections with at most three living non-Travellers or on the [Mastermind](https://wiki.bloodontheclocktower.com/Mastermind)’s extra day. Allow a different day, including adding the Ferryman that day. Announce who gets one token back. Restore only dead players still in the game who spent a token on a previous day, including a counted hand or a gift to the [Beggar](https://wiki.bloodontheclocktower.com/Beggar). Keep earlier ballots and gifts intact. A saved token stays one token. A token spent on the final day stays spent. Never repeat the return if play continues.
- **[Buddhist](https://wiki.bloodontheclocktower.com/Buddhist#How_to_Run)** applies on every script. Announce which veterans have agreed to listen. They stay silent even in private for the first two minutes of each day. Count this time within discussion and announce when they may speak. Removing the Buddhist lifts the restriction immediately.
- All others: shown for reference (ability, night reminder); the Storyteller applies them.

**[Ventriloquist](https://wiki.bloodontheclocktower.com/Ventriloquist)** ★ During nominations listen for a genuine attempt to claim a different character before voting ends. On that day's execution the Storyteller may save that player, even if evil. Never save a Demon to hand evil the win. Count the execution either way. Announce only the outcome and keep the cause for the review. The choice expires with this execution.

### Cross-script and Traveller rulings

- ⚠ Track each [Slayer](https://wiki.bloodontheclocktower.com/Slayer) and [Virgin](https://wiki.bloodontheclocktower.com/Virgin) by person. With [Pope](https://wiki.bloodontheclocktower.com/Pope) copies, an [Apprentice](https://wiki.bloodontheclocktower.com/Apprentice) or a [Bone Collector](https://wiki.bloodontheclocktower.com/Bone_Collector) restoration, let the Storyteller resolve them in either order. Travellers still cannot be nominated. A [Barista](https://wiki.bloodontheclocktower.com/Barista) bonus belongs only to its recipient. Check the new Demon and the living count afresh for each shot.
- ⚠ A [Philosopher](https://wiki.bloodontheclocktower.com/Philosopher) who was drunk or poisoned when choosing gained nothing. After the poison wears off, still take their apparent Slayer shot or Virgin nomination privately. Spend only that person’s apparent use. Nobody dies from it. See the Sects & Violets rules on failed choices.

- The [Drunk](https://wiki.bloodontheclocktower.com/Drunk) has no Townsfolk ability. A [Barista](https://wiki.bloodontheclocktower.com/Barista) requiring true information affects what the Storyteller shows, including on a pretend turn. The Drunk still cannot kill as the Slayer, execute as the Virgin or protect as the Monk.
- A protected [Imp](https://wiki.bloodontheclocktower.com/Imp) must actually die for a starpass. A protected [Mayor](https://wiki.bloodontheclocktower.com/Mayor) must be about to die before offering a replacement. Check the [Innkeeper](https://wiki.bloodontheclocktower.com/Innkeeper) and [Tea Lady](https://wiki.bloodontheclocktower.com/Tea_Lady) as well as Monk protection. Include the Tea Lady while a Bone Collector has restored her ability. With two distinct [Butler](https://wiki.bloodontheclocktower.com/Butler) choices via a [Barista](https://wiki.bloodontheclocktower.com/Barista), keep both Masters on the private reminder. Treat each choice as a restriction for the day (app interpretation). Never automatically change a vote.
- The [Fortune Teller](https://wiki.bloodontheclocktower.com/Fortune_Teller) needs one good red herring. When the [Philosopher](https://wiki.bloodontheclocktower.com/Philosopher), [Pit-Hag](https://wiki.bloodontheclocktower.com/Pit-Hag), Apprentice or Cacklejack introduces the ability, ★ ask privately if none has been set. Keep the same mark for this game, including across copies (app choice). A failed change creates no mark.
- For the [Chef](https://wiki.bloodontheclocktower.com/Chef), check each neighbouring pair separately. A flexible registration can count on just one side. The [Librarian](https://wiki.bloodontheclocktower.com/Librarian) can learn zero if every actual Outsider registers away. The [Spy](https://wiki.bloodontheclocktower.com/Spy) and [Recluse](https://wiki.bloodontheclocktower.com/Recluse) need working abilities. Check the subject's impairment separately from the recipient's. The [Barista](https://wiki.bloodontheclocktower.com/Barista) truth effect takes priority over registration and the [Vortox](https://wiki.bloodontheclocktower.com/Vortox). A Vortox otherwise requires false Townsfolk clues even when poisoned.
- The [Undertaker](https://wiki.bloodontheclocktower.com/Undertaker) sees one character that died by execution. With a [Butcher](https://wiki.bloodontheclocktower.com/Butcher) second vote, keep the execution warnings and check both deaths. Exile, survival and executing a corpse give no clue. ★ Choose privately if both died. Read the character at death, including before [Hindu](https://wiki.bloodontheclocktower.com/Hindu) reincarnation. A [Zombuul](https://wiki.bloodontheclocktower.com/Zombuul) counts when first registering as dead by execution. A later execution while already registering as dead adds no second clue.
- [Ravenkeeper](https://wiki.bloodontheclocktower.com/Ravenkeeper) checks the role at the death. Changing an already dead player into one cannot trigger it retroactively.
- With a [Bishop](https://wiki.bloodontheclocktower.com/Bishop), the Storyteller's nomination spends the [Virgin](https://wiki.bloodontheclocktower.com/Virgin) without executing anyone. A Butcher's extra nomination is the Butcher's own. On a sheet that records nominations, use the speaker at nomination time even if a Bishop joins or leaves before the [Gnome](https://wiki.bloodontheclocktower.com/Gnome), [Witch](https://wiki.bloodontheclocktower.com/Witch) or Virgin is resolved. On a standard sheet, recording a Storyteller nomination of the Virgin also counts toward the Bishop's requirement. A [Traveller](https://wiki.bloodontheclocktower.com/Travellers) with the Virgin ability still cannot be nominated.
- A working [Mayor](https://wiki.bloodontheclocktower.com/Mayor) wins for their current team. A [Bone Collector](https://wiki.bloodontheclocktower.com/Bone_Collector) can restore the ability without adding a living player, just as for an Undertaker. With both Mayor and Vortox triggering at dusk, simultaneous wins favour good ([rulebook, Ending the Game](https://www.rulespal.com/rulebooks/blood-on-the-clocktower.pdf#page=18)). A working [Evil Twin](https://wiki.bloodontheclocktower.com/Evil_Twin) pair still prevents a good win.

## 4. Resolution rules the engine applies

### 4.1 Effective state

- **Drunk / poisoned**: no ability, but they _think_ they have it and the ST runs them as if they do.
- **When an ability ends** (death, character change), its ongoing effects end. Example: the Poisoner becomes the Imp, so the poisoned player is healthy again.
- **Registration** (Spy, Recluse): never auto-resolved. Any calculation touching them returns _every_ legal answer, labelled.

### 4.2 Night death resolution (Imp target T)

1. Imp dead, drunk or poisoned: no kill.
2. T is dead: nothing.
3. T is Monk-protected (Monk alive, sober, healthy): nothing.
4. T is a sober, healthy Soldier: nothing.
5. T is a sober, healthy Mayor: ★ ST picks who dies. It may be the Mayor, or someone else. If the replacement is dead, a Soldier or Monk-protected, nobody dies.
6. T is the Imp: starpass (4.4).
7. Otherwise T dies. If T is the Ravenkeeper, add their step this night.

### 4.3 Death by day

- **Execution** (vote or Virgin): record "died by execution" for the Undertaker. Saint executed: evil wins. Imp executed: check the Scarlet Woman.
- **Slayer, Gunslinger**: death, but not an execution.
- **The execution ends the day** ⚠: there's at most one a day (Glossary), so once someone is executed there are no more nominations, and night comes next (wiki, Psychopath: "No more players may be nominated or executed today… the day ends, since there is only one execution per day"). Other deaths by day don't end it. A working Butcher (S&V Traveller) may nominate once more after the first execution, so then it's the second. The Day screen says so and offers only _End the day_ (`dayIsOver`; tests in `actions.test.ts`).

### 4.4 Starpass

- ⚠ A [Barista](https://wiki.bloodontheclocktower.com/Barista) second turn repeats the recipient’s own turn. Never repeat a different player’s [Imp](https://wiki.bloodontheclocktower.com/Imp) attack for a newly promoted Minion. If the Imp changed before its slot, the new holder can still take their own turn.
- ⚠ On a later night a [Bone Collector](https://wiki.bloodontheclocktower.com/Bone_Collector) can restore the dead Imp’s ability while the new Imp is alive. Keep both turns separate, even after reopening. The old Imp remains dead and cannot die again to pass the character on. If the Bone Collector dies before the old Imp acts, the restored turn disappears.

The Imp targets themself (and isn't protected or poisoned), so the Imp dies. Then:

- If the Scarlet Woman's ability applies, she becomes the Imp.
- Otherwise ★ the ST picks an alive Minion to become the Imp (with only one alive Minion, it's them).
- If there's no alive Minion, good wins.

### 4.5 Scarlet Woman check (whenever the Demon dies)

The [Scarlet Woman](https://wiki.bloodontheclocktower.com/Scarlet_Woman) takes over when she's alive, sober and healthy and **at least five non-Travellers register alive immediately before the death**. She becomes the same Demon. In ordinary Trouble Brewing, losing the last Demon without a successor gives good the win.

**Several Demons ⚠** Apply the [Scarlet Woman’s](https://wiki.bloodontheclocktower.com/Scarlet_Woman) check to each qualifying Demon death, even with a different Demon still alive. A [Pit-Hag](https://wiki.bloodontheclocktower.com/Pit-Hag) can create a Pukka before the Imp dies. In that case an eligible Scarlet Woman becomes the Imp. Apply the [Fang Gu jinx](https://wiki.bloodontheclocktower.com/Scarlet_Woman#Related_Jinxes) when the jump already supplies a new Fang Gu. We read the jinx as specific to that interaction. See the [community guide on which Demons trigger succession](https://cfailde.github.io/BotC-guide/BotC%20Guide.html#:~:text=Can%20any%20Demon%20trigger%20the%20Scarlet%20Woman).

**Zombuul on a mixed sheet.** Check on the first apparent death. If the Scarlet Woman qualifies, she becomes a fresh Zombuul and the original stays alive. Tell her privately. While the original still registers dead, its real death gives her no second chance. If the Zombuul is [drunk or poisoned](https://wiki.bloodontheclocktower.com/States) when killed, its registration ability is off. Count that living player in the five and check succession normally. Never announce a return to life or a second death to the town. An attack or execution that fails to cause even an apparent death does nothing. If the Zombuul is already impaired before its first death, it dies outright and the usual succession check applies.

This is our reading of [registration](https://wiki.bloodontheclocktower.com/Glossary) and the [Zombuul almanac](https://wiki.bloodontheclocktower.com/Zombuul#How_to_Run). [Edd Gabriel’s answer about the Mayor](https://www.reddit.com/r/BloodOnTheClocktower/comments/s4v5io/mayorzombuul_clarification/) limits the exceptions to attacks and keeping the game going. The [community Guide to the Clocktower](https://cfailde.github.io/BotC-guide/BotC%20Guide.html#:~:text=Does%20the%20Scarlet%20Woman%20become%20the%20Demon%20after%20the%20Zombuul) explicitly describes the two Demons. We found no direct publisher ruling naming the pair or special [jinx](https://wiki.bloodontheclocktower.com/Djinn).

### 4.5a Votes (shown, not tracked)

A nominee needs votes from at least half the living players to be "on the block" (Rules Explanation: "at least 50% of the living players or no execution occurs"). The app shows that number. A later nominee needs more to replace them; the same number is a tie and nobody is executed.

- [Dead players](https://wiki.bloodontheclocktower.com/Glossary) and [Travellers](https://wiki.bloodontheclocktower.com/Travellers) have one vote after death. A new death after resurrection gives a fresh token. The [Zombuul](https://wiki.bloodontheclocktower.com/Zombuul) gets the usual token when they appear to die. Supporting an exile costs nothing.
- During the day on any script, click or tap a dead player to check and correct a manual token, or double-click or double-tap for a shortcut. A hand recorded on a nomination already spends the token. Correct that hand on its nomination. A token given to the [Beggar](https://wiki.bloodontheclocktower.com/Beggar) cannot be spent again. With a working [Voudon](https://wiki.bloodontheclocktower.com/Voudon), dead players vote freely and keep their token status.

### 4.6 Win checks (after every death, and at end of day)

- **Good**: the Demon is dead and nobody takes over.
- **Evil**: only **2** non-traveller players are alive.
- Count the Demon as one of those two. [Travellers](https://wiki.bloodontheclocktower.com/Travellers#How_To_Run) of either team, including Hindu returns, count while alive for the [execution threshold](https://wiki.bloodontheclocktower.com/Glossary). An exiled Traveller who dies gets one dead vote. Dead votes add to the tally without raising the minimum. With the Demon, two Townsfolk and four Travellers, four votes are needed and it’s final three. Losing a Townsfolk leaves six alive but only two non-Travellers. Losing a Traveller leaves three non-Travellers.
- **Evil**: the Saint was executed while sober and healthy.
- **The Mayor's team** wins with a working ability at dusk, exactly 3 alive (including Travellers) and no execution. See the cross-script rulings above.

The app never ends the game silently: the confirm step of the action that causes a win says so ("This ends the game: good wins"), and confirming ends it. At dusk, _End the day_ becomes "good wins (Mayor)" when the Mayor's condition holds. Undo reverts either.

---

## 5. Sources

- Official character data, night order and jinxes, published by The Pandemonium Institute for toolmakers: <https://github.com/ThePandemoniumInstitute/botc-release/tree/main/resources/data> (`roles.json`, `nightsheet.json`, `jinxes.json`). Character icons are under `resources/characters/tb/`. Use is subject to the [Community Created Content Policy](https://bloodontheclocktower.com/pages/community-created-content-policy).
- Official wiki character pages (Summary, How to Run, Examples): Imp, Scarlet Woman, Fortune Teller, Drunk, Spy, Recluse, Chef, Empath, Mayor, Virgin, Slayer, Monk, Poisoner, Ravenkeeper, Undertaker, Librarian, Butler, Scapegoat, Gunslinger, Beggar, Bureaucrat, Thief, at `https://wiki.bloodontheclocktower.com/<Name>`.
- Official wiki Glossary (alive/dead, neighbour, Minion/Demon Info 7+, win conditions, exile, execution): <https://wiki.bloodontheclocktower.com/Glossary>
- Official wiki Professor page ("How to Run"): deaths in the night are declared at dawn. <https://wiki.bloodontheclocktower.com/Professor>
- Official wiki Travellers page (who plays one, what everyone's told, more than 15 people): <https://wiki.bloodontheclocktower.com/Travellers>. And the Fabled page.
- Minion/Demon Info wording cross-checked against the community Town Square grimoire (bra1n/townsquare).
