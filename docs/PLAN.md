# BOTC Storyteller App — Plan

A phone app that runs a Blood on the Clocktower game for the Storyteller. You set up the grimoire once, then it steps you through every night in the correct order. Before each prompt it reminds you of the current situation (poisoned, drunk, red herring, protections). It works out true info where it can, and asks you whenever something is your call. **It never invents false info.**

Rules spec: [RULES_TROUBLE_BREWING.md](RULES_TROUBLE_BREWING.md)

---

## 1. Decisions so far

| Topic                                   | Decision                                                                                                                                                                         |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Platform                                | Installable web app (PWA), fully offline once installed. Target phone: **Android** (Chrome).                                                                                     |
| Scripts                                 | **Trouble Brewing** in v1, **Sects & Violets** added 2026-10-09, **Bad Moon Rising** 2026-10-11. Custom appears as "coming later".                                               |
| Custom (far future)                     | Build your own script from any official characters, including experimental ones. Night order comes automatically from the official master night sheet.                           |
| Handing out characters                  | Physical bag. You enter what each seat drew.                                                                                                                                     |
| Info for sober, healthy players         | The app **suggests the true info** and you can change it. Spy/Recluse cases show every legal answer and you pick.                                                                |
| Info for poisoned/drunk players         | Big warning, the truth shown "for reference only", and a few believable false answers **suggested** (dashed). Never pre-selected: you always pick. (Changed 2026-10-09.)         |
| False info the rules require            | The Vortox (and the Savant's false half): the true answer is greyed out and false answers suggested.                                                                             |
| Night deaths                            | The app resolves them (Monk, Soldier, poison, starpass) and **you confirm**. It asks you for Mayor bounces and which Minion becomes the Imp.                                     |
| Washerwoman/Librarian/Investigator info | Chosen at their night-1 step (like every other info role, the Drunk included), checked by the app, with "Suggest true info" for a sober one.                                     |
| Day tracking (v1)                       | Executions, deaths, Slayer shot, Virgin trigger, exiles, win alerts. Track dead votes on every script. Only record full nominations and hands for the Flowergirl and Town Crier. |
| Users                                   | Any number of hosts, each with their own games, players and stats behind a password, on any device (§2f). (Changed 2026-11-05: was one phone and no server.)                     |
| Artwork                                 | Official character icons from The Pandemonium Institute's toolmaker resources, with the "Community Created Content" logo shown on the About screen.                              |
| Fabled & Loric                          | Choose by purpose in setup and prepared bags. The four mid-game options come first during play (see §2d).                                                                        |
| Who builds                              | I build and test. You test on your phone and direct.                                                                                                                             |
| Night steps                             | You **hand the phone to the woken player**, who taps their own choice in a locked player mode (§2a).                                                                             |

---

## 2. What v1 does

**In v1**

0. **Keeping the phone awake**: the app keeps the screen on at night and while the day's timer runs, but battery saving can stop it, and with the screen off the timer can't sound its alarm. The About page says how to stop that: on Android, the Caffeine app; on iPhone, the free StayOn app (a Control Center switch; it needs Picture in Picture), or Auto-Lock → Never (and Low Power Mode off). Before a Storyteller's first finished game, starting a game shows the tip for their kind of phone first, with "More in About". "Yes, I've done that" means that Storyteller isn't shown it again (shared with the group); "Not now" asks next time.
1. **Players page**: everyone you play with, in two columns: **Coming** and **Not coming**. It works like an RSVP list for the next game, shared with everyone, so anyone can see who's coming (and Storytellers can prepare bags for that many: the bags screen marks that size, e.g. "7 are coming"). Tap a name to move it across; hold a name to rename or remove it. _Finished: clear the list_ (after the last game, not between games: it asks first) takes everyone off, ready for next time; the Storyteller stays. The **Storyteller** is one of them: tap the box at the top and pick a name, add someone new, or choose _Unknown: someone needs to sign up_. Who's storytelling the next game is shared too, so everyone sees who signed up (or that nobody has). While storytelling they're in neither column and get no seat; when someone else takes over, they go back to the column they were in. Starting a game with nobody signed up asks first. Saying who you are to make a prepared bag is separate and changes nothing for anyone else, so people can make bags while someone else hosts. Each game notes who's running it from the moment it's created (and again when night 1 starts), and shows them rather than whoever has signed up for the next one, so someone signing up on their own phone doesn't take over a game that's still being set up. Changing the Storyteller on the phone that's setting a game up changes that game's too. A past game always shows its own Storyteller. Older games didn't note it, so once over they just say "Storyteller".
2. **Characters (the bag)**: if there's a prepared bag for this many players, whether to use it is asked first (see Prepared bags). Otherwise, tap the tokens you put in the bag. _Random legal bag_ keeps the ones you tapped ("Your pick") and fills the rest; press it again for a different fill. It picks the Demon's bluffs at random too, and the red herring if there's a Fortune Teller, so the bag's ready to use. Those work the same way: ones you chose by hand stay, and a bluff you chose is kept out of the bag. If your picks can't make a legal bag (e.g. 2 Minions for 7 players) it says why. The app checks them against the player count (Baron, Drunk's Townsfolk token, Travellers not counted) and deals exactly those at random. Changing the bag later keeps the grimoire in step: a swapped token goes to the same player. Underneath go any Fabled & Loric (in a pop-up), then, with a Fortune Teller in the bag (or a Drunk who thinks they're one), the **red herring as a character**: whoever gets it is the red herring. Until night 1 starts it goes with that character (dealt, handed out, moved, or its person replaced), and it's cleared if that character or the Fortune Teller leaves the bag. Then the **Demon's 3 bluffs** whenever the Demon will learn them (7 or more players, or the Toymaker; never with Tor): good characters on the script that aren't in the bag, with the Drunk's Townsfolk marked. A prepared bag brings its own. Putting a bluff's character in the bag takes it off the bluffs. Both have to be chosen before going on: _Next_ and handing out characters wait for them. _Next_ stays in view at the bottom, and says what's still to choose.
   - **Travellers come first**, at the top of the step ("Is anyone leaving early, or playing a Traveller?"), since they change how many characters everyone else needs. Tap one, then say **who it's for**: _Someone at random_ (it goes in the bag with everyone else's characters, and whoever draws it plays it) or someone in particular, like whoever has to leave early (the game can go on without a Traveller, but not without its Demon). A game can have some of each. Nothing's chosen until it's tapped, and _Next_ waits for the answer. Then good or evil (the Storyteller's choice), or _Decide later_. From then on the card shows each Traveller, who it's for and their side; tap either to change it, or to take the Traveller out. Changing it after the characters have been handed out means handing them out again, and it says so. At least 5 people can't be Travellers: when there's no room for another, the rest are greyed out, and it says why. With more than 15 people, it says how many have to be. Someone who's coming later joins once they're here (_Traveller joins_ on the Day screen). Random Travellers are a house rule: officially, people choose to be one, and which.
   - **A Traveller that's been given to someone is theirs wherever they sit.** Their seat says which one while people are being seated, nobody else can draw it, and it goes along when they're moved ("Move people"). Dragging the token to someone else gives it to them, and so does replacing the person. If that person's taken out of the game, their Traveller goes too, so everyone else's characters still add up. Tapping anyone's seat offers _Make them a Traveller_.
3. **Grimoire, step 1: seat everyone.** Names only, no characters yet: drag people to where they really sit and the Storyteller's name to where they sit (it never changes anyone's neighbours; seat 1 is the first person clockwise from the Storyteller). Then the characters.
   - **Gardener** replaces the normal choice. Tap Assign characters, drag tokens on the seated grimoire, then tap Show assigned characters. Players pass the phone clockwise from the Storyteller, holding to reveal their own token. No shuffle, spin or re-roll. The pair in a Revolutionary game is assigned before the reveal like everyone else. The Storyteller can also confirm an in-person deal.
   - **Hand them out on the phone** (quickest). Players come up clockwise (seat 1 first). The Storyteller's screen says who's first, with their photo: the first person clockwise from them, so the direction is clear. After that it names each next person. Each taps "Show me" and sees a character drawn at random from those still to hand out, with its ability: on a prize wheel (a vertical reel of every character on the script, in play or not, so it gives nothing away). The wheel is a real physics run: friction slows it, and each peg must bend the ticker flap to get past (tick); short of speed, the flap pushes it back. The app picks a start speed whose run comes to rest on the drawn character by itself, favouring ones that only just creep over the last peg or get pushed back off the next or instantly, the Storyteller's choice. They hide it and either hand the phone back (locked; hold to continue) or, with "Pass it on", pass it to the next player clockwise, who must press and hold to see theirs (so a stray tap while passing shows nothing). The Drunk sees their Townsfolk. Someone who's been given a Traveller is shown it straight away (no wheel: it isn't a draw); one for someone at random is drawn like any other character, and is on everyone's wheel. A Traveller's screen says which side they're on, if you've decided (the Storyteller's screen lists the ones still to come, each with a Good/Evil switch), and that everyone will know which Traveller they are, but not their side. Seat k gets the k-th draw, so every character is at the right seat; seats and characters are then fixed (the grimoire is view-only; changing the bag or Undo reopens it). When the phone is back with the Storyteller, a "Ready for night 1" screen shows the grimoire, the Travellers (a reminder to tell everyone who they are, and for each one, which side the phone told them, or that it's changed since, or to tell them in private), the red herring and bluffs, and starts night 1. A reload never re-shows or re-draws a character. If the characters are changed after some people have seen theirs, the app says to hand them all out again.
     - **Re-rolls**, a house rule the user's group asked for (not in the official rules): tap someone while seating and _Allow a re-roll_ (1, or up to 3 with +). Their seat shows RE-ROLL, and the Storyteller's hand-out screen lists who can still re-roll. When they see their character, _Re-roll_ puts it back and draws another: always one they haven't had, from those still to hand out, never a Traveller that's for someone else. (Someone who's been given a Traveller doesn't draw, so they can't re-roll.) If there's nothing like that left, they're told so. A reload doesn't give re-rolls back; starting the hand-out again does.
     - **Good or evil**, another house rule the user's group asked for: tap someone while seating and _Make them good or evil_. When they're handed out, they draw a character from that side if there's one left (the Drunk counts as good); if that side's all gone, whatever's left. A re-roll stays on their side too. Their seat shows GOOD or EVIL, and the hand-out screen lists them.
   - **Place them yourself** (from the physical bag): the dealt tokens appear; drag them to who really has them ("Move roles"), or "Move people" (tokens stay put). Tapping a seat shows the role and its ability, a Traveller's alignment, _Make them a Traveller_, and replace/remove person. Apart from that, it never offers characters that aren't in the bag. (While people are still being seated, the same pop-up doesn't show a role: nobody has one yet.)
4. **Night-1 prep**: the red herring (now on a player) and the bluffs chosen with the characters, to look over. Change opens the picker again; if they aren't chosen, or a bluff is in play now, the picker is there to finish them. Everything is checked against the rules (counts, Baron, Drunk's character not in play, and so on). The Washerwoman/Librarian/Investigator info is chosen at their night step, in any order (character first or players first).
5. **Night runner**: one step per character, in official order, showing only the characters in play and awake tonight. **You hand the phone to the woken player**, and they make their own choice on it. Each step goes:
   1. **Storyteller brief** (only you see it): e.g. "⚠ Monk is POISONED (Poisoner, night 2)" or "Red herring: Mia · Demon: Zoe · Recluse: Ben may ping", with the grimoire: the woken player outlined in gold and anyone relevant in another colour (the Empath's alive neighbours, the Demon and red herring for the Fortune Teller, the Monk-protected player for the Imp, ...). For a drunk or poisoned player the true answer is shown too, marked "for reference only" and never pre-selected.
   2. **Player screen** (locked, see §2a): who has the phone, small at the top (photo and name: a reminder for the Storyteller), then the message for the player, e.g. "You are the Fortune Teller. Choose 2 players.", with the seat circle (names only) to tap. For info-only steps (Washerwoman, Empath, Chef, bluffs) it just shows the info.
   3. **Back to you** (choice steps only): their choice and the answer (the true answer for a sober, healthy player; the warning for a poisoned/drunk one). You tell them, or show them a result screen. You can step back to the brief at any time.
   4. **Next step.** After info has been shown (a number, a token, the grimoire, or a Fortune Teller/Ravenkeeper answer shown on the phone), unlocking goes straight to the next step. Undo brings the step back to show it again.
6. **Other nights**: Monk, the Imp's kill (Monk, Soldier, poisoned Imp; ★ who dies instead of the Mayor; starpass, with ★ which Minion unless the Scarlet Woman must take it), "You are the Imp" for a new Demon, the Ravenkeeper on the night they die, the Undertaker after an execution death. The plan updates as the night goes (a Ravenkeeper killed tonight gets their step).
7. **Dawn**: "Announce: Zoe died tonight." Deaths come from the steps you confirmed.
8. **Day screen**, in two parts. First everyone talks; _Proceed to nominations_ (or the timer's _Nominations_ button) moves on, and _Back to the day_ goes back if that was too early, picking the discussion timer up where it was. What only matters once nominations start waits for them: the votes needed, recording nominations, executions, the Virgin, the Witch, the Gunslinger, and _End the day_. Grimoire (dead players shrouded). Tap a player and a pop-up lists what could happen to them right now, each with a hint ("Zoe dies, good wins", "Nothing happens, but it's used up"). Or tap _Execution_, _Slayer shot_, _Virgin nominated_, _Gunslinger shot_, _Exile_ or _Someone died_ and then the player on the grimoire (anyone it can't apply to is greyed out). Either way the pop-up shows what follows (Scarlet Woman takeover, game end) and asks any ★ question (Recluse as the Demon, Spy as a Townsfolk, Scapegoat) before anything is recorded. _Traveller joins_ picks the seat from dotted spaces on the circle. _End the day_ ends the game instead if the Mayor wins.
9. **Wins**: the confirm step of whatever causes a win says so ("This ends the game: good wins"), and confirming goes straight to the Game over screen. Undo goes back.
10. **Past games**: _Previous games_ near the bottom of the home screen opens a list of the days you played ("Tue 6 Oct 2026 · 3 games"); a day opens its games, latest first: "Game 3", how long it took and the time of day it started ("35m · started 7:42 PM"), tiny tokens of the characters in play (Demon, Minions, Outsiders, Townsfolk) with the count in brackets, and who won. _Review game_ (or tapping a past game) opens its review. First the grimoire as the game began, with each character's name under the player, to tell the table who was who; under it, who the red herring or the Evil Twin's twin was, who made the prepared bag and who joined later. Then everything that happened, night by night and day by day, made to be skimmed: each line starts with the token it's about and is kept short (who chose or learned what, and whether they were drunk or poisoned, who died, what happened each day), and what matters is bold and in colour: "yes", "right" and surviving are green, deaths, "no" and "wrong" are red, and good and evil are in their own colours. Routine steps (Minion/Demon info, the Spy, "You are") are left out. _Step through it_, at the very end, goes one thing at a time with the grimoire as it was at each moment. The review only reads a game, so it can't be deleted from there: each game in _Previous games_ has a _Delete_ button. It opens a pop-up that shows the game and what deleting changes, asks a second time, then needs a button held down for 2 seconds. Stats are always worked out from the games that are left, so they update by themselves. Next to it is a small _Move_, for a game that was started with the wrong host (§2f).
11. **Undo** for any action. **Auto-save**, so closing the app mid-game loses nothing. Multiple saved games.
12. **Spy view**: a read-only grimoire you can hand to the Spy.
13. **Screen stays awake** during the night (Android Wake Lock). Dark theme by default.

### 2a. Handing the phone to a player (player mode)

The phone is literally in a player's hands, so player mode is a **locked kiosk**:

- **Nothing secret is reachable.** The player screen shows names, seats and dead/alive (public info only), plus their message and choices. No roles, no grimoire, no back/next buttons. At night, dead/alive is as it was at dusk: who died tonight is only announced at dawn. If they pick someone who died (or came back) earlier tonight and their ability can't take them, the Storyteller is told, and they choose again.
- **No accidental navigation.** No Storyteller controls exist on the screen. The Android back gesture is captured and does nothing. Pull-to-refresh, double-tap zoom, long-press menus and text selection are all disabled.
- **No Confirm step** (changed 2026-11-25). The player's last pick goes straight to "You chose" with each chosen player's photo and name (or the character), a big **Change** in the middle for a slip, and "Hand the phone back to the Storyteller". Handing the phone back means they're happy with it. Illegal picks are blocked (e.g. the Monk can't pick themself).
- **Only the Storyteller moves on.** Getting back to your screens takes a deliberate **press-and-hold (~1.5 s)**, labelled for the Storyteller, so a stray tap does nothing. A hold finishes while the finger is still down, so the next screen appears under it: letting go is never a tap on whatever is there now (the click that comes with it is swallowed; iPhones especially sent it on). Holding a button never selects text either. On a computer, where holding a button isn't expected, hold buttons say "Press and hold", and a click that's too short says to keep holding (phones don't need telling).
- **Crash-safe.** If the app is closed or reloaded during player mode, it reopens on the locked hand-back screen, never on the grimoire.

### 2b. Day screen helpers

- Anywhere you pick a player (red herring, 1-of-2 info, who dies instead of the Mayor, the day's actions), it's on the grimoire, with anyone who isn't a valid pick greyed out.
- **Things to watch**: notes on the Virgin, Slayer, Saint, Mayor, Butler's Master, vote-changing Travellers, Gunslinger, Scapegoat, and what happens if the Demon is executed, each saying what being drunk or poisoned changes. Notes only come up for what can still happen in this game in this part of the day: nothing about execution once someone has been executed, and only the Slayer's shot before nominations start. A character's notes say which part of the day they're for (`dayNoticesWhen`).
  - **Short, with pictures**: players show as their character's icon, name and photo, and characters as their icon, instead of "(seat 10)" and "is the Virgin": "If [Imp] Zac is executed, the game continues and [Scarlet Woman] Ziggy becomes the [Imp]." (`note` in `engine/day/note.ts`.)
  - **Spelled out**: a note says what each thing that could happen today leads to, worked out by playing it through the rules (`whatHappens` in `engine/day/outcome.ts`), so every script's twists are in and a note never disagrees with recording it: "Luca can shoot once. If Luca shoots [Imp] Josh, the game continues and [Scarlet Woman] Ed becomes the [Imp]", one sentence for each Demon. The same goes for the Gunslinger's shot, a cursed Demon nominating (the Witch), a mad Demon (the Cerenovus), the Saint, the good Twin, the Zombuul's first death, the Mastermind's extra day and the Devil's Advocate's choice. With 3 alive, the Demon's note also says that executing anyone else ends the game.
  - **Picked out to skim**, bold and in colour: "the game continues" in green, "the game ends and good wins" in red, and other things that matter a lot ("they die", "can't die", "that player is executed and the day ends") in amber (white inside an amber warning).
  - **Buttons right there**: a note about something to record has that button under it, the same as in "What happened today?": Slayer shot, Virgin nominated, Gunslinger shot, a cursed player nominated (the Witch), executing someone who broke madness, the Tinker dying, a Doomsayer call.
- **Reminder tokens on the grimoire** (Poisoned, Master, Red herring, …) with the official art of the character that placed them, instead of a text list.
- **Show grimoire & things to watch**: the hidden grimoire's button says both, since showing it also shows the day's notes.
- **The day ends with its execution**: once today's execution has happened (and no Butcher can add another), the Day screen says "That's today's execution, so the day is over: no more nominations" and offers _End the day_, even if it happened while everyone was talking (a mad player executed), and stops offering nominations.
- **Demon bluffs** behind a button on the Day screen (for when the Demon asks again). They show on a screen of their own, the way the Demon saw them on night 1, so the grimoire isn't on show while the Demon looks: only the Storyteller's press-and-hold goes back.
- **Votes to put someone on the block** normally shows half the living players (Travellers included), rounded up. While the Voudon works, show who can vote in place of vote targets.
- **Timed nomination**: an optional accusation-then-defence countdown (1 min each by default, adjustable in Settings), once nominations have started. It belongs to its day: one still running when the day ends doesn't carry over (the day's own timer starts fresh each day too).
- The Storyteller's name is shown where they sit in the circle.
- **Prepared bags**: from the home screen, make bags for a script and player count ahead of time, or while someone else is hosting a game. Starting a game with that many players asks whether to use one. Saying yes only fills in the game, so the Storyteller can still change their mind or start again: the bag comes off their saved bags when the game starts (the Review step and the hand-out's "Ready for night 1" say so), and is deleted once that game is over. It's back if that game is deleted or switched to other characters. Only the phone running a game tidies up after it: another phone might not have that game yet, or not as it is now. Bags are for the players who aren't Travellers, so Travellers come first on the Characters step, which also says when there are bags for fewer players. Travellers coming or going don't change whose bag it is.
  - **Using one is asked outright**, and has to be answered before choosing characters. (It used to just show the bags at the top, and people took that to mean they were already using one.) "There's a bag ready for 8 players. Use it?", then a Yes for each person who has any, and "No, I'll choose the characters". Yes to your own is a press-and-hold ("Yes, I'm Nick: use my bag"), because you'll see what's in it; with several, it opens them to choose from. After a No, _Use a prepared bag instead_ goes back to the question. Once one's in, the step says "✓ Using Josh's bag", with _Change_ if there are others or _Don't use it_ if not. If it stops fitting (someone joins or leaves, or is playing a Traveller), that's said, and it asks about the bags that do fit.
  - **The counts stay in view**: while picking characters (prepared bags and the Characters step), how many of each type there are, and how many are needed, stay pinned at the top as you scroll.
  - **Fabled & Loric can go in too**, and come into the game with the bag (added to any it already has). They count when checking the bag (the Sentinel's extra or missing Outsider).
  - **So does the Fortune Teller's red herring**, needed with a Fortune Teller in the bag. Offer Random first or let the Storyteller pick any good character in the bag (the Fortune Teller too). Whoever gets it in the game is the red herring. With only a Drunk who thinks they're the Fortune Teller, it's optional.
  - **So do the Demon's bluffs**, needed (all 3) whenever the Demon will learn them: good characters on the script that aren't in the bag, up to 3, whenever the Demon will learn them, by the same rule as a game: 7 or more players, or the Toymaker in a smaller one, never with Tor. So for a 5 or 6 player bag, the Toymaker goes in first. Choosing the bag at the Characters step sets them for night 1 (a bag without bluffs leaves the game's own, minus any now in play). They're as private as the rest of the bag.
  - **Each bag belongs to whoever made it**, and nobody else sees what's in it: that would spoil a game they might play in. So nothing shows until you've said who you are, every time the bags open: "Who are you?" (with who it was last time on that phone pointed out, but nobody chosen), then "Are you Josh?". "Yes, I'm Josh" is a press-and-hold, not a tap, so neither a stray tap nor the wrong name opens someone's bags.
  - **Several people can make bags at once**, on their own phones or taking turns on one, even while someone's hosting: saying who you are there never changes who's storytelling. (It used to ask if you were the Storyteller, so making a bag meant going back to say you were.) The bags screen and the Characters step check for other phones' bags as they open, rather than within a minute.
  - **Another Storyteller can use someone's bags**: the question at the Characters step includes other people's for that many players, by who made them and how many, never what's in them ("Yes, use Josh's bag": their oldest). Its characters show once it's in the game. If whoever made it is playing in this game, it says they may recognise the characters, and Yes is a press-and-hold.
  - **The game review says whose bag it was** ("Bag made by: Josh", with their photo), as well as who ran the game, since the bag itself is gone once the game is over.
  - **Everyone can see who has bags ready**: the bags screen lists each number of players with the picture and name of whoever has a bag ready for it, and how many, never what's in them. It spreads the work out (no need for another 7-player bag if there are plenty and nobody's made an 8), and shows if the only bag for a size belongs to someone who rarely storytells. Tap a number to prepare a bag for it. A bag in a game doesn't count, since it isn't ready for another one.
  - Taking someone off the players list deletes their bags (it says so first), since nobody could reach them any more.
  - Bags from before they had owners go to whoever's name was typed as Storyteller, and that person joins the players list (not playing) if they weren't on it.
- **Sects & Violets helpers** (details in the rules doc, §5 and §6):
  - **Dead votes** on every script throughout the day. Click or tap a dead player on either circle to check and correct their token, or double-click or double-tap to change a manual vote. Gold means available and crossed means used. The public circle keeps roles private. The Ferryman asks for a final-day ruling at dawn and names the players getting votes back.
  - **Nominations as they happen** on scripts with the Flowergirl or Town Crier. Tap who nominated, who they nominated, and each hand that goes up, with the grimoire hidden or not (it's all public). That works out what the Flowergirl and Town Crier learn, ghost votes, who's on the block, and sets off the Witch's curse. Optional: those answers can be marked by hand.
  - **Savant visit**: 2 statements ready at once, checked against the grimoire. In New, tap either suggestion to change only that one and hold to confirm a spoken visit. More options opens the full editor. Bluff ideas use public names only. Gentle, Medium or Strong says how much they give away, with the day's recommendation marked; any can be picked. New statements at a tap, or write your own; everything by topic or about one player, and the tips, are a step further in. Read them out, or hand the phone over to show them: both are as good as each other.
  - **Juggler guesses**: tap a player, then the character. Safe in front of everyone: nothing says who's right or who's really the Juggler, and someone faking it looks the same.
  - The Savant and Juggler buttons are always on the Day screen on a script that has them, in both parts of the day, hidden grimoire or not, whoever's in play. They always ask who's using them, so anyone can be bluffing.
  - The Artist has no button of their own: a note says how to answer, and tapping them marks their question as used.
  - The Klutz's choice; the Vortox's "no execution, evil wins" at dusk.

### 2d. Fabled and Loric

In setup and prepared bags, browse all optional Storyteller characters by purpose. During discussion, nominations and in the private night grimoire, _Fabled & Loric_ offers only the applicable mid-game options. Rules chosen during setup have their own reference section. _Read aloud_ shows the changes, covers the grimoire and separates public wording from Storyteller instructions. _Announced · Continue_ applies the changes together and brings any new day reminders into view. Each token has a short reason to use it. Show abilities reveals the full wording. The Djinn is automatic. The grimoire shows active tokens in the middle. Tap one for its ability.

Game review uses the same events for both the summary and step-by-step view. It shows the final setup choices, mid-game changes and individual Fabled and Loric effects. Anyone viewing a finished game can see assigned Angel and Hell’s Librarian consequences and delivered Zenomancer messages. Draft goals and clues stay out of the recap. A saved consequence records an assignment. A confirmed attack change records the Demon, original target and any replacement. Existing games show only the details they recorded.

### 2h. Putting the app on a phone (added 2026-11-25)

A first visit in a phone browser opens **Add to your Home Screen**. The guide shows the browser menu, highlights the next taps and keeps build and update controls on the following screen. [Safari on iPhone](https://support.apple.com/en-au/guide/iphone/iph42ab2f3a7/ios) has a left menu or a direct Share button, followed by Add to Home Screen. [Chrome on Android](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=en) can offer a native install prompt or its menu. In Messenger and similar apps, try opening the same site in the phone browser on a tap, with a copyable link if the app blocks the handoff. Keep that fallback available through help when browser detection misses. **I’ve done that** and **Hold to skip** remember the answer only on this phone. Skip the guide on desktop and when already running from the Home Screen. The searchable guide keeps the iPhone storage note. Design preview uses the same layout with simulated actions.

### 2g. The Storyteller's guide (added 2026-11-23, reworked 2026-11-25)

For anyone storytelling for the first time, or running a script they haven't before. It opens from the home screen and About (and for someone just looking), and **from a game or its setup with the ⓘ by Undo**. It opens over the screen it came from, which stays exactly as it was underneath (the day's timer keeps running and its alarm still sounds, the grimoire stays shown, a half-made bag keeps its picks), and back (the button or the phone's back gesture) goes straight there. From a game, the game's script comes first.

- **Search first**: a big search bar at the top that stays in reach while scrolling, with searches to try (dusk, drunk, register as, mad, execution, Poisoner). Results come as **one list**, best first: anything whose name or title matches (a word, a character, a piece of advice, an example bag), then mentions. Characters match on their name and what their sheet says, not on every note about them (so "poison" finds the Poisoner, the Pukka, the No Dashii…, not every character a Poisoner could poison). Every word typed has to match, in any form ("madness" finds mad, "executions" finds execution, "poisoning" finds poisoned), by other names ("sunset" finds dusk) and players' nicknames (FT, SW, DA, ST); one or two letters only match a whole word.
- **Words** are only found by searching (no list): just the ones that aren't obvious (dusk, dawn, drunk, poisoned, sober and healthy, register as, mad, in play, execution vs dying, exile, alignment, bluffs, red herring, your call…), some with an example ("drunk until dusk" from the Sailor: the rest of that night and all of the next day).
- **Characters** cover the entire official roster offline, with the current script first. Pictures, search, example bags and script overviews open a short ability and tip. Only Full character guide opens the separate page with instructions, a worked example, tricky cases, relevant jinxes and a link to the character’s official wiki page. Back restores the summary. Add this material for every new character.
- The Djinn guide lists the official jinxes by pair and can preview combinations of editions without editing a game. The whole public sheet determines which rules to announce in every game. The Djinn appears automatically when any apply. No per-bag or per-game selections.
- **Running a good game**: aim for a close final day, help the team that's behind (quietly, and never by handing them the win), make wrong info believable, back up evil's bluffs, mistakes, new players.
- **Making a good bag**: general advice that holds for any script (where to start, giving good something to learn and evil something to work against, Outsiders, the Demon's bluffs); then each script: what it's like and what to watch for (Trouble Brewing's Drunk and red herring are there), and **example bags** (3 or 4 a script, Trouble Brewing's from the official advice, with why each works and what to watch for). Tap a character in an example bag for what its sheet says. Every example is checked to be a legal bag.
- **The official quizzes** (Fundamentals, Travellers, Fabled, and easy and intermediate quizzes for each script), linked.

**While making a prepared bag** (not at a game's Characters step, where the ⓘ by Undo has it all): once the bag is full, a note on anything worth a second look (nobody who learns anything, a Poisoner with little to poison, or, in Trouble Brewing, nothing that can make good's info wrong); "Tips for what's in the bag" (folded away); and "How to make a good bag, with example bags", which opens the guide at that script. They're advice, never rules: the bag is still fine to use.

There are no dotted or hover-to-explain words anywhere (tried, and taken out: too busy, and hover means nothing on a phone).

The guide is in our own words, from the official glossary, Storyteller advice and character pages, and the rules docs here (`src/data/guide/`: `terms.ts`, `advice.ts`, `bagHints.ts`, `search.ts`, `characters/`; tests in `guide.test.ts`).

### 2e. Stats

_Stats_ on the home screen adds up every finished game on the phone (deleted games are gone for good). Filters: script, and all time or just the latest game night (games less than 6 hours apart).

- **Overview**: games, time played, average length, good vs evil wins, and every game as a square coloured by who won (tap one for how it was won and a link to its review).
- **Players**, ranked by one stat at a time, as a percentage of the games each played (anyone with fewer than 3 games goes after the rest) or as a count: wins (split as good / as evil), killed first (the first to die at night; leaving doesn't count), executed first, made the final 3 (alive when only 3 players were left, Travellers not counted), games as evil, games played. Tap someone for all their stats, streaks, results and characters dealt.
- **MVP** follows the winner and reason on Game over and in review, including older games. The Storyteller can pick one participant on the circle, including a Traveller who left early, or choose No MVP. Leaving without choosing keeps the question open. A correction replaces the previous choice, and Decide later reopens it. Guests only see the outcome. Stats includes the total per player and everyone tied for the most awards. A later decision leaves the end time, duration and seating suggestions intact.
- **Fun facts** (win streaks, the Demon the most, the Demon's favourite target, longest and quickest games…), **how games were won**, and **how each Demon did**.

- **Storytellers** is a separate view beside the Stats title. Players opens by default and both views share the time and script filters. Compare recorded Storytellers by number of games, time from the first night to the result, average game length and number of participants, total player-hours, each team's win rate and share reaching the final three. Count a game once if it ever reached three living non-Travellers, using the same record as player stats. Player-hours count actual time at the table including Travellers, accounting for late arrivals and early departures. Dead players still participate. Each Storyteller's details include their scripts, largest game, average number of days and how often good won after reaching the final three. Show how many games have no Storyteller recorded and omit them from comparisons. Missing times do not count towards duration averages.
- **Games missing a Storyteller** open from the filtered Storyteller stats or Previous games. In Game review an unlocked host can select a person or enter someone new, then hold for two seconds to confirm permanently. This leaves the next game, RSVPs, result, timing and MVP alone. If two devices do this offline, the first choice backed up wins.
- **Win rate** lists players by their latest rate in the selected window, highest first. Keep the filters pinned. In New, players can highlight their name locally in Stats, see a compact overview and switch between Rankings, Win rate and Records. Storytellers have the same overview treatment for their totals. The horizontal axis numbers the group's games after filtering, oldest first. Players qualify after three appearances. Draw their line from the first game they played to the group's latest game. A missed game leaves the line flat and does not use up one of their last ten results. Overall uses all their results through that point. Alternate colours on tied stretches. Tap a line or name to hide it and use the names or Show all to bring players back.

It's all worked out from the games' event logs (`engine/history/stats.ts`): nothing extra is saved.

### 2f. Hosts and online backup

On **Choose a location**, tap a host. **Join as a player** opens public stats and attendance with no password. A protected location asks for the password after **Sign in as Storyteller** and remembers it until logout or a password change. Names and reminders are public.

New locations default to protected. Turning off the password allows anyone with the link to join as Storyteller and sync private games, bags and settings, including edits and deletions. Joining still keeps the usual identity prompts in the app. The open key never grants management of the location. If created without a password, only the creating browser can add one through Settings. That management grant survives logout until a password is set. For a previously protected location the existing password still controls management. Enabling protection revokes the open key. Devices keep data already downloaded for offline use.

- **Just looking, without the password** (added 2026-11-22): _Join as a player_ opens its finished games and stats, plus the players page to say who's coming and change photos, and that's all: no games in progress (they'd show who's who), no prepared bags or settings, and nothing else can be started, changed or deleted (no adding, renaming or removing players either). RSVPs and photos go up through `POST /api/hosts/:id/players`, which only takes `active` and `photo` for players already on the list. The server decides what's sent (`POST /api/hosts/:id/view`: the players, and games with a GameEnded; anything else is sent as gone, so a reopened game disappears again), so it doesn't depend on the app hiding things. What's seen is kept apart from the host's own data on that device, and never sent back. Reloading keeps the player view. Use _Log out_ at the bottom of Home or tap the location name to return to the location picker and choose a role again.

- **Games never wait for the network.** Everything a host saves goes on the device first, then backs up to Cloudflare D1 whenever there's a connection. Other devices using that host get the same things. A game in play goes up at most once a minute, and straight away when it ends or the app is left. The home screen says whether everything's backed up. One failed try isn't mentioned (a phone takes a moment to reconnect when it wakes up), and it only warns when something really is waiting to go up.
- **The latest change wins**, for each game, player, bag and the settings. Deleting spreads to other devices. The server keeps the data of deleted things, so they can be brought back by hand.
- **A game in progress on another device** says so on the home screen, with who's hosting it, and warns before opening it here, because that shows every player's character. Two devices playing the same game at once isn't merged: only one's moves are kept. Deleting it from another device would end it on the one hosting it, so that says so and needs a press-and-hold.
- **Moving a game that was started with the wrong host** (added 2026-12-14): _Move_ under a previous game, small because it should hardly ever be needed. It says what it's for, and asks which host the game was meant for (and its password if protected and this device doesn't have it). Then _Who was who?_: the table as it was, everyone in their seat with their character, and the other host's players at the bottom to put next to who they were, by dragging them there or by tapping them as it asks ("Who's Michael?"). Each goes beside the person, not over them, so anyone who isn't right stands out. The Storyteller and whoever made the bag are asked about too.
  - **Nobody's filled in**, since both lists can have a Michael who isn't the same one. The likeliest people are only put first.
  - Someone who isn't on the other list can be added to it, with their photo, and not marked as coming.
  - After that it's one of the other host's own games: in its previous games, review and stats, with the same people as on its list, and the date and times it was really played. It can be moved again if that was a mistake too.
  - **It needs a connection, and can't be lost on the way**: it's saved with the other host on the server first, and only then leaves this one. If anything goes wrong it's simply still here.
- **Passwords are only lightly protected, as agreed**: scrambled (salted SHA-256), and capitals don't matter. They keep out trolls and mistakes, not anyone determined. If the reminder doesn't help, `npm run reset-host-password` sets a new one. A new password locks out every other device until they enter it.
- **Each location is separate.** Creating or opening a host never copies device data, matches people or offers an import. Only Move under Previous games takes a chosen game to another location.
- **Device-only games** stay available separately on the host picker, including older saves. Copies already imported by earlier versions stay hidden. Offline, previously used hosts still open and the device can be used on its own.
- **The server** is `functions/api/` and `server/api.ts`. It stores each saved thing as JSON it doesn't look inside (except to tell a finished game from one still being played, for someone just looking), so new kinds of data (custom scripts) need no server change. Preview URLs use a separate database.

- Angel, Buddhist, Toymaker, Storm Catcher and Tor have reminders in the official night order. The Duchess uses her slot only after exactly three volunteers agree by day. The Storyteller chooses one false answer, then shows each visitor their own number privately.
- The Angel's players are chosen by consent during Night 1 prep and announced at the Angel step. Deaths open separate decisions. The Storyteller can write a consequence, adapt an example or dismiss it. Reminders follow the person to their night step, day or nominations and can be edited from the private grimoire. The Angel leaves before the final day's discussion.
- Hindu prompts immediately for up to four reincarnations, with the edition’s Traveller tokens, private role reveal and public announcement. The opening announcement covers the standard Demon win rule or optional Minion takeover. God of Ug needs the opening read-aloud only.
- Bootlegger offers extra characters from the other playable sheets and house rules saved at the current location. Attach them to a game or prepared bag. Show the same public additions, abilities and jinxes before night one and in the guide even if none of the extra characters were dealt. Keep the original script for stats.
- Revolutionary pairs consenting neighbours in the setup grimoire, before dealing. Ask privately whether the pair should draw at random or both be good or evil. The phone deals them first. Let the Storyteller choose the second matching character or let that partner draw randomly without interrupting Pass it on. Before night one, ask privately whether to wake both for support. Keep this choice editable in the grimoire. Both marks follow the players through seat swaps. The Storyteller can record one false registration for an ability, or decide a real team change for both.
- Fiddler can be added and announced at any time. Call the contest from the private day controls, the Demon’s seat or the night grimoire. The contest replaces normal play, keeps the choice private and records both counts and the winning team in the game review.
- Hell’s Librarian shares Angel’s private reminders. Tap a player in the day or night grimoire and choose Broke silence to record an incident. The public timer stays unchanged, and the only prompts after the announcement are for incidents the Storyteller records.
- With the Buddhist, the first two minutes of each discussion are for newer players. Show the countdown and the time reserved for everyone afterward. When veterans can join in, show it on the timer and use the configured sound and vibration.
- Before night one, the Storyteller gets a read-aloud explanation of every Fabled and Loric in play, both after handout and in setup review. Keep private details out of the announcements.
- Spirit of Ivory gives both bag builders and the opening announcement the setup numbers. Only the private grimoire shows the actual evil count. Check the limit when the Goon or Fang Gu would add an evil player.
- For Deus ex Fiasco, one private reminder follows the game through discussion, nominations and night information. A correction can be held for announcement at dawn. Dismissing it hides the reminder everywhere for this game.
- The ones that change what the app does are built in: **Toymaker** (separate Minion and Demon introductions even with five or six players, three private bluffs, and one shared record of the required night off across Demon changes), **Tor** (no Minion or Demon info), **Sentinel** (tap the adjusted counts in either bag builder to see the other setup effects and choose one fewer, the same or one more Outsider. Random respects that choice and the available characters), **Doomsayer** (record a public call, pick a living teammate and track each caller’s use across the game).
- The rest are reference only for now (their ability and night reminder): the Storyteller runs them.

### 2c. Day timer

When the night ends, a countdown starts by itself: discussion, then (optionally) nominations. It beeps and vibrates a minute before and when time's up, and the screen stays awake while it runs. You can add 1 or 2 minutes, pause, or move on early. The defaults are the app's own suggestion (the rules leave timing to the Storyteller) and can be changed in Settings:

- Discussion: 2 min + 30 s per living player, +2 min on day 1, between 3 and 12 min.
- Nominations: 1 min + 20 s per living player, between 2 and 6 min (or off).

**Not in v1** (but planned for): game history and day-by-day timeline (the data is recorded from day one, so this is just a screen later), Fabled, other scripts, the custom script builder.

---

## 3. How it's built

### 3.1 Stack

| Piece               | Choice                                                                    | Why                                                                                               |
| ------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Language            | TypeScript, strict mode                                                   | The rules engine is complicated, so types catch mistakes early.                                   |
| UI                  | React + Vite                                                              | Mainstream, fast, easy to find help for.                                                          |
| App updates         | Every 30s while visible, on return, online or manually on Home and About  | Recheck before applying. Only reload the tab that asked, away from gameplay.                      |
| Offline/installable | `vite-plugin-pwa` (service worker + manifest)                             | Works with no signal mid-game, and installs to the home screen.                                   |
| State               | Small Zustand store wrapping the engine                                   | Kept thin, because the logic lives in the engine.                                                 |
| Navigation          | Screens are chosen from saved app state, not from URLs                    | Reloading resumes exactly where you were, and the back gesture can't jump you out of player mode. |
| Storage             | IndexedDB via Dexie                                                       | Reliable on-device storage for saved games.                                                       |
| Validation          | zod                                                                       | Checks saved games and imported scripts before trusting them.                                     |
| Tests               | Vitest (engine scenarios), Playwright later (phone-sized end-to-end runs) |                                                                                                   |
| Hosting             | Cloudflare Pages, from the private GitHub repo                            | Free, HTTPS (required for install), deploys on every push, and preview URLs for branches.         |
| CI                  | GitHub Actions: type-check, lint, test, build on every push               |                                                                                                   |

### 3.2 Layers (the main defence against technical debt)

```
 official data  ──►  ENGINE (pure TypeScript)  ──►  APP (store + storage)  ──►  UI (React)
 roles.json         rules, night order,             events in, state out,       screens only,
 nightsheet.json    validation, suggestions         undo, auto-save             no rules logic
```

- **Engine** has **no React and no browser code**. It's plain functions you can test in isolation. All the rules live here.
- **UI** never contains rules. If a screen needs to know "is this player poisoned?", it asks the engine.
- **Official data is generated, never hand-edited.** A script (`scripts/sync-official-data.ts`) downloads The Pandemonium Institute's `roles.json`, `nightsheet.json` and `jinxes.json`, validates them, and commits them. New characters or night-order changes are one command away.

### 3.3 Event log as the source of truth

Every Storyteller action is saved as an **event**: `CharacterAssigned`, `PoisonerChose`, `PlayerDied`, `SlayerShot`, and so on. The current game state is always _calculated_ by replaying the events.

That one decision gives us:

- **Undo**: drop the last event.
- **History later for free**: the day-by-day view just reads the log.
- **Crash safety**: events are appended to storage as they happen.
- **Testability**: a test is a list of events plus "the engine should say X".
- **Future sync** (if ever needed): send events between devices.

Saved games carry a **format version** with migration functions, so old saves keep loading as the app evolves.

### 3.4 Propose → confirm → commit

The engine never quietly changes the game. For anything with consequences, it **proposes** ("Imp chose Zoe. Zoe is the sober Soldier, so no death"), shows you, and only **commits** the events once you confirm. Wherever the rules say "Storyteller's choice", the proposal is a question with the legal options, not an answer.

### 3.5 Character modules

Every character is a small module implementing one interface:

```ts
interface CharacterModule {
  id: CharacterId; // "fortuneteller"
  nightStep?(ctx: NightContext): NightStepSpec | null; // null = doesn't wake tonight
  notices?(ctx: NightContext): Notice[]; // context shown before the prompt
  suggest?(ctx: NightContext, input: StepInput): Suggestion; // true info, or choice points
  resolve?(ctx: NightContext, input: StepInput): Proposal; // what happens, for you to confirm
  setupModifier?(counts: TeamCounts): TeamCounts; // Baron: +2 Outsiders
  validateSetup?(state: GameState): Issue[];
}
```

There is also a **generic fallback module** used for any character without a dedicated one. It shows the official reminder text in the correct night-order slot. So a custom script with any official character works on day one in a basic way, and dedicated modules add the smart parts over time. This is how Bad Moon Rising, Sects & Violets and Custom get added without touching the core.

### 3.6 Status and registration model

- **Statuses** (poisoned, drunk, safe, master, used ability, died today, …) are reminder tokens with a **source** and an **expiry** ("until dusk", "until dawn", "permanent"). If the source loses their ability (e.g. the Poisoner dies, or is poisoned, or changes character), its effects end automatically. Because drunkenness can switch off other drunkenness (the Philosopher), this is worked out repeatedly until it settles.
- Some effects are worked out live rather than stored: the No Dashii's poisoned neighbours move as soon as the neighbours change.
- **Alignment** is separate from character (S&V): Snake Charmer and Fang Gu change it, the Pit-Hag and Barber don't.
- **Registration** (Spy, Recluse) is never auto-decided. Any calculation that touches them returns every legal answer, labelled, e.g. _"Empath: 0, or 1 if Ben (Recluse) registers evil."_

---

## 4. Scaffold

```
BOTC_App/
├─ docs/
│  ├─ PLAN.md                     ← this file
│  ├─ RULES_TROUBLE_BREWING.md    ← rules spec the tests are written against
│  └─ decisions/                  ← short notes on why big choices were made
├─ scripts/
│  └─ sync-official-data.ts       ← pulls official roles/night order/jinxes
├─ public/                        ← app icons, manifest images, CCC logo
├─ src/
│  ├─ data/
│  │  ├─ official/                ← generated JSON (never hand-edited)
│  │  ├─ scripts/                 ← trouble-brewing.json (official script format)
│  │  └─ setupTable.ts            ← player count → TF/OS/MN/DM
│  ├─ engine/                     ← pure TypeScript, no React
│  │  ├─ model/                   ← types, events, derived state
│  │  ├─ reducer.ts               ← applyEvent(state, event) → state
│  │  ├─ selectors/               ← seating & neighbours, alive counts, statuses
│  │  ├─ setup/                   ← count rules, setup validation
│  │  ├─ night/                   ← build tonight's step list from the master order
│  │  ├─ day/                     ← execution, Slayer, Virgin, exile, traveller join
│  │  ├─ resolution/              ← demon attack, starpass, Scarlet Woman, win checks
│  │  ├─ characters/
│  │  │  ├─ tb/                   ← 22 modules: washerwoman.ts … imp.ts
│  │  │  ├─ travellers/           ← scapegoat.ts, bureaucrat.ts, thief.ts, …
│  │  │  ├─ generic.ts            ← fallback for any official character
│  │  │  └─ registry.ts
│  │  └─ __tests__/scenarios/     ← e.g. imp-starpass-scarlet-woman.test.ts
│  ├─ app/
│  │  ├─ store.ts                 ← events, dispatch, undo, derived state
│  │  ├─ persistence/             ← IndexedDB, versioned save format, migrations
│  │  └─ wakeLock.ts
│  └─ ui/
│     ├─ screens/                 ← Home, NewGame/*, Grimoire, Night/*, Day, GameOver, About
│     └─ components/              ← Token, SeatCircle, PlayerPicker, CharacterPicker,
│                                    NoticeBanner, ShowToPlayer, ConfirmSheet
├─ .github/workflows/             ← ci.yml (checks; Cloudflare Pages does the deploying)
└─ package.json, vite.config.ts, tsconfig.json
```

---

## 5. Screens (phone, portrait)

```
 1. YOUR BRIEF                      2. PLAYER SCREEN (locked)          3. BACK TO YOU
┌─ NIGHT 2 · step 5 of 9 ────────┐ ┌────────────────────────────────┐ ┌─ NIGHT 2 · step 5 of 9 ────────┐
│ FORTUNE TELLER — Steve (3)     │ │  You are the Fortune Teller.   │ │ Steve chose: Mia, Lee          │
│ ✔ Sober & healthy              │ │  Choose 2 players.             │ │ ┌────────────────────────────┐ │
│ Red herring: Mia (4)           │ │                                │ │ │ NOD: YES                   │ │
│ Demon: Zoe (1)                 │ │   [ seat circle, names only ]  │ │ │ Mia is the red herring     │ │
│ ⚠ Recluse Ben (5) may ping     │ │                                │ │ └────────────────────────────┘ │
│                                │ │  Mia ✓  Lee ✓                  │ │                                │
│                                │ │  [ Change ]     [ Confirm ]    │ │ [ Brief ] [ Show result ] [Next▶]│
│ [ Hand to player ▶ ]           │ │ → then "Hand the phone back"   │ │                                │
└────────────────────────────────┘ │   (hold 1.5 s to unlock)       │ └────────────────────────────────┘
                                   └────────────────────────────────┘
```

---

## 6. Correctness strategy

1. **The rules doc is the spec.** Every ★ (Storyteller's choice) in it becomes a question in the app, and every ⚠ becomes a test.
2. **Scenario tests** for the tricky stuff: Drunk Washerwoman; Poisoner hits the Monk; Imp kills a Monk-protected player; Imp kills the Soldier while the Soldier is poisoned; Mayor bounce onto the Ravenkeeper; starpass with and without the Scarlet Woman; the Scarlet Woman at exactly 5 alive versus 4; Virgin nominated by the Spy and by the Drunk; Slayer shoots the Recluse; Empath skipping dead neighbours; Chef pairs wrapping round the circle; Undertaker after an exile; Saint executed while poisoned; evil wins at 2 alive with a Traveller still alive.
3. **The night order comes from official data**, not from my memory, and the sync script fails loudly if the official file changes shape.
4. **When in doubt, the app asks.** A wrong automatic decision is worse than one extra tap.

---

## 7. Roadmap

| Phase                        | Delivers                                                                                                                            | You can test                     |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| **0. Scaffold** ✅           | Project, CI, data sync, engine types, empty screens, deployed to a URL                                                              | Install it on your Android phone |
| **1. Setup + grimoire** ✅   | Players clockwise, circle view, character picker (incl. Drunk & travellers), night-1 prep, validation, save/resume                  | Set up a real game end-to-end    |
| **2. First night** ✅        | Night runner for night 1, show-to-player screens, true-info suggestions, poison/drunk warnings                                      | Run night 1 of a real game       |
| **3. Other nights + day** ✅ | Night\* steps, death resolution, starpass, Scarlet Woman, Ravenkeeper, Undertaker, day actions, win alerts, undo                    | **Run a full game: v1**          |
| **4. Hardening**             | Phone end-to-end tests, offline checks, polish from your playtest feedback                                                          |                                  |
| **5. Sects & Violets** ✅    | All 25 characters + the 5 S&V Travellers: alignment changes, ability lifetimes, madness, Vortox, multiple Demons                    | Run an S&V game                  |
| **6. Bad Moon Rising** ✅    | All 25 characters + the 5 BMR Travellers: protection from death, Zombuul, Pukka, Shabaloth, Po, Lunatic, Goon, Exorcist, Mastermind | Run a BMR game                   |
| Live                         | [Custom scripts](CUSTOM_SCRIPTS.md) using the three editions, with printable and phone sheets                                       |                                  |
| Later                        | Nominations & votes beyond S&V, additional characters                                                                               |                                  |

---

## 8. Assumptions (agreed 2026-10-05)

1. Seat 1 is at the top of the circle and seats go clockwise. You can reorder seats and insert travellers between any two seats, mid-game too.
2. For poisoned/drunk players, the true info is shown **for reference only**, clearly marked, never pre-selected or suggested.
3. 5–15 players plus up to 5 travellers.
4. The Undertaker step is skipped automatically when nobody died by execution (shown as "skipped" so you know).
5. All 18 official travellers are pickable. The 5 Trouble Brewing travellers get full support in v1; others show their official text and night prompt via the generic module.
6. Evil travellers are reminded to be shown the Demon when they join.
7. English only.
8. **No house rules.** Official rules only, with two exceptions the user asked for, both when handing out characters on the phone and off unless set for a player: re-rolls, and making someone good or evil.
9. Edge cases won't all be right first time. Playtest findings become new scenario tests, so a bug that's fixed stays fixed.

## 9. Open questions

None right now. (Hosting is settled: private GitHub repo `nicholasnucifora/botc_app`, deployed by Cloudflare Pages.)
