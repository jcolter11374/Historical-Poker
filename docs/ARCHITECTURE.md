# Architecture

How the code fits together. Read the README first.

## The big picture

```
 chapter data ──┐        game catalog (src/games) ──registered in──▶ RSDP engine
 (src/chapters) │                 ▲                                  (packages/engine)
                ▼                 │                                        ▲
  UI (src/ui) ──calls──▶ Session (src/table/session.ts) ──builds hands for─┘
      ▲                        │
      └──── snapshot() ◀───────┤
                               └──asks──▶ character (src/bots/personality.ts)
                                              └──bends──▶ RSDP Live's bot and coach (src/bots/rsdp, a copy)
                                                              └──taught the old games by──▶ src/bots/games.ts
  progress (src/progress) ◀── App saves wins and settings
```

- **The engine** plays one hand at a time: deals, enforces betting rules, works out pots and side pots, runs draws, and settles the showdown. It knows nothing about chapters, stories or bots. It is a copy of RSDP Live's engine; see [ENGINE.md](ENGINE.md). It already runs RSDP Live's twelve games and the home-game extras.
- **The game catalog** (`src/games/catalog.ts`) lists every game the story uses, old and new, as a `GameDef`: the engine spec, the showdown rules, the deck, the style of forced bets, a rules card for the player, and how to describe a hand in words. The historical games each have their own file (`primero.ts`, `brag.ts`, `poque.ts`, `straightPoker.ts`, `fiveCardStud.ts`, `fiveCardDraw.ts`); `award.ts` has the shared "best hand wins" helpers. `guide.ts` is the teaching side of every game: tips and easy mistakes for the rules sheet, the reminders a hint adds for each betting round, and the betting and house extras in words. `registerGames()` registers the historical games with the engine; RSDP Live's own games are already there.
- **The Session** (`src/table/session.ts`) is the table between hands, for any chapter. It holds the four seats and their money, works out which stage and game the next hand is, moves the buck, turns the stage's unit into forced bets (`src/table/stakes.ts`), builds the engine's input, asks bots to act or draw, picks lines for the characters, runs lessons and story beats, handles buy-backs and the finale, gives hints, and decides when the chapter is won or lost. It has no React in it, so tests play whole chapters with it.
- **Bots** (`src/bots/`): the rivals think with RSDP Live's practice bot and the hints come from RSDP Live's coach, both copied into `src/bots/rsdp/` (see [BOTS.md](BOTS.md); treat that folder like the engine: don't edit it casually). The bot sizes up a hand by dealing the unseen cards out a few hundred times, weighs every way to draw, and bets by one of RSDP's three levels. `games.ts` teaches it the games RSDP Live lacks (their decks and hand rankings, from `src/games/`). `personality.ts` (`play()`) is the character on top: each rival's level and numbers bend the bot's play (looser, more careful, bluffing, trapping, on tilt). The Session keeps what the bots remember: RSDP's record of how everyone has played this sitting (`players`) and who is on tilt (`checkTempers`). See GAME_DESIGN.md, "How the bots think".
- **A chapter** (`src/chapters/<name>.ts`) is data: story text, stages and lessons, the three rivals (personality, tell, lines, art), story beats and the ending. `types.ts` documents every field; `cast.ts` has helpers so a chapter file stays short (`rival()`, `lines()`, `say()`, standard seat positions); a stage can have its own room (`scene`) and its own art and places for the rivals (`seats`), as the Boom's final table does, and `TableScreen` works out the rivals as the current stage seats them; `index.ts` is the order of chapters and the unlock rules.
- **Practice** (`src/practice/index.ts`) builds the practice list from the chapters and turns a pick into an ordinary `Chapter` with `practice: true` (one stage, no story), so the same Session and table screen play it. The only change in the Session for practice: `inFinalStage()` is always false, so everyone buys back in and the table never ends. See GAME_DESIGN.md, "Practice".
- **Math Mode** (`src/math/index.ts`) makes sums for young players from what the player can already see: `outsQuestion()` counts the unseen cards that make a better kind of hand, `dealQuestion()` compares the pot with the price of a call. It has no React and changes nothing in the game. `TableScreen` builds the questions from the snapshot (and `session.teacherAdvice()`, RSDP's coach tip, for the winning chance) once per decision, and `src/ui/MathStrip.tsx` shows them on the dialogue strip. See GAME_DESIGN.md, "Math Mode".
- **Progress** (`src/progress/save.ts`) is two small JSON objects in local storage: `historical-poker/progress` (chapters started and won; hints, sound, music and Math Mode; the Math Mode stars) and `historical-poker/tables` (a chapter left part-way, by chapter id). **Save slots:** three players can each keep a save. Slot 1 uses exactly those two keys, so a save from before slots existed is slot 1 with no migration; slots 2 and 3 use `historical-poker/slot2/progress`, `historical-poker/slot2/tables` and so on; `historical-poker/slots` holds the names and the slot played last. `save.ts` remembers the slot in play (`currentSlot`, `pickSlot`) and every load and save function works on it, so the rest of the code never passes a slot number; `slotSummaries`, `nameSlot` and `clearSlot` look at any slot, for the "Who's playing?" screen. `App.playAs` switches slot and reloads progress and tables into React state. To add a fourth slot, change `SLOT_COUNT` and make room for a fourth card in `PlayersScreen.tsx`. The keys keep the game's first name, Historical Poker, on purpose: renaming them would lose every player's progress. A table is saved with `Session.saveTable()`, which works only between hands and returns plain data (`SavedTable`: seats' money, buck, hand number, stage, game, stakes level, lessons given, the bots' record of how everyone has played, story-beat state, queued scene lines), and is picked up with `Session.resume(chapter, saved)`, which returns null if the save no longer fits the chapter (then the chapter starts afresh). If you add state to the Session that must survive a reload, add it to both and bump `TABLE_SAVE_VERSION`. `App` saves after every hand (`TableScreen`'s `onHandOver`) and on leaving, only for chapters in `CHAPTERS` (not practice tables), and clears a chapter's table when it ends.
- **The UI** (`src/ui/`) shows `session.snapshot()` and calls session methods. It never changes game state itself.
- **Full screen** (`src/ui/fullscreen.ts`): `useFullscreen()` wraps the browser's Fullscreen API (with the older `webkit` names) for the "Full screen" link on the chapter select. It asks for the whole page (`document.documentElement`), so it survives every screen change, and tries to lock the screen sideways. `supported` is false where the browser can't, and the link is then left out.
- **Controllers** (`src/ui/gamepad.ts`): a gaming handheld's or gamepad's sticks, D-pad and buttons (the browser's Gamepad API), and a keyboard's arrow keys. No screen knows about controllers: every control is a real button, so the module only moves the keyboard focus to the nearest button in the direction pressed (`nearest()`) and clicks the focused one. `App` starts it once (`startPad()`). A screen offers a shortcut by marking a button with `data-pad`: `back` (the back button presses it: the rules sheet's close, "Skip", "All chapters", practice's way back), `rules` and `hint` (the other two face buttons), `less` and `more` (the shoulder buttons, on the bet size), and `go` (pressed by the choose button when nothing is highlighted: the opening pictures). While a dialog is open (`aria-modal="true"`) only its buttons can be reached. The class `pad-mode` on `<html>` (set by a controller or arrow key, cleared by a touch or click) draws the bright ring round the focused control (`styles.css`), and in it a fresh set of chips takes the highlight by itself: the wide chip, else check or call, never Fold. Which face button chooses can be swapped (`swapChoose()`, local storage key `historical-poker/pad-swap`, for the device, not the save slot). New buttons need nothing done to be reachable.
- **Sound** (`src/ui/sound.ts`): sound effects made in code with the Web Audio API, and the music player, which loops each chapter's music file without a gap. The music itself is written in `tools/music/` ([MUSIC.md](MUSIC.md)). `src/ui/useTableFx.ts` compares each snapshot with the last and turns the difference into sounds and chips flying across the felt.

## Screens

`App.tsx` switches between eight screens:

1. **Chapter select** (`ChapterSelect.tsx`): the deck case.
2. **Intro** (`IntroScreen` in `App.tsx`): story, "the story so far" when jumping ahead, the cast. Behind it: the chapter's title painting (`scene.title`) with the text on a left-hand shade, or the table room if there is no painting.
3. **Table** (`TableScreen.tsx`): a `Session` for the chapter.
4. **Ending** (`EndScreen` in `App.tsx`): outro, keepsake, history, next chapter.
5. **Practice** (`PracticeScreen.tsx`): the list of games, from "Practice any game" on the chapter select. Sitting down opens the table screen with a practice Session; leaving it comes back here.
6. **Who's playing?** (`PlayersScreen.tsx`): the three save slots as three cards on the deck case; pick one, name an empty one, rename or clear. Shown first when two or more slots are in use, and from "Change player" on the chapter select. `openingSlot()` in save.ts decides this when the game loads; with one slot in use it opens on that slot, even if an empty one was played last.
7. **The opening** and 8. **the ending** (`Montage.tsx`): paintings with one caption each, wiping from one to the next. The slides are data in `src/story/montages.ts` (`OPENING`, `CLOSING`); what follows the last slide (the title and "Take a seat", or the credits) is passed in by `App.tsx`. The opening's title sits on its own painting, `public/art/title-screen.webp` (`finishImage`), with the text at the top. The chapter select sits on the painting of the open case, `public/art/chapter-select.webp`. The opening shows first when `progress.seenOpening` is false; the ending is reached from the last chapter's ending screen. Both can be watched again from the chapter select.

Everything is laid out on a fixed 1600 x 900 stage (`Stage.tsx`) that scales to fit the window, so positions in chapter files are plain stage pixels.

**Small screens.** When the stage is drawn at less than 0.75 scale, `Stage` sets the CSS variable `--boost` (1 to 1.6) and the class `stage-compact`, and `useCompact()` returns true. The "Small screens" block at the end of `styles.css` enlarges words and controls by `--boost` with the CSS `scale` property, leaving the painting alone. A phone held upright gets the "turn sideways" card (`RotateHint`, shown by a CSS media query). `Stage` also undoes any scrolling a focused button causes (`unscroll`), since the stage is bigger than the window before it is scaled. On larger screens a story card too tall for the stage (a recap plus a long intro, as in The Last Table) shrinks until it fits (`StoryCard` in `App.tsx`), so the button is never below the screen. The story screens' cards do scroll on a phone, so their buttons take focus with `ref={focusOnMount}` (no scrolling) instead of `autoFocus`.

## One hand, start to finish

1. `TableScreen` calls `session.startHand()`.
2. Between hands the session has already prepared this hand (`prepareNextHand`): it found the stage and game, raised the stakes if a level was reached, queued any moment, stage opening or lesson as a scene, and set up a bomb pot if due.
3. `startHand` moves the buck to the next player still in, shuffles the game's deck with the browser's crypto random source (or arranges it, for the tutorial or a cheat), works out the forced bets, and calls `engine.startHand()`.
4. If a rival is to act, `TableScreen` waits about a second and calls `session.botStep()`. RSDP's bot, bent by the character (`play()`), decides from what that seat can see (or chooses cards to draw); the session passes that to `engine.act()` or `engine.draw()`. The session may also record a tell and a line of dialogue.
5. If the player is to act, `TableScreen` shows chip buttons built from `session.legal()`, or in a draw, selectable cards and a Draw chip (`session.draw()`).
6. When the hand ends, the engine settles every pot (split pots, side pots, two boards) using the game's `awardPortion`. The session copies the stacks back, writes the one-line summary, handles buy-backs or exits, the stake, the cheat and the finale, and checks whether the chapter is over.

## The table screen

`TableScreen.tsx` draws in layers, back to front (see `Scene.tsx`):

1. **Background**: the room. A painting if the chapter has one (`scene.background`), else a placeholder drawn in code from the chapter's `palette`: a dark wall, lamp glow and grain.
2. **Rivals**: each character's picture, from `art.place`. A character without art is a painted silhouette in their colour (`kind: 'placeholder'`).
3. **Table front**: the table, drawn over the rivals so they sit behind it. A cut-out image, or a felt ellipse in the palette's colours.
4. **On the felt**: name plates (with money, cards and hand names at showdown), the buck, the board or boards, the pot, the player's hand. The felt is laid out for the hand on it (`snap.hand.family`), not for `snap.play`: between hands `play` is already the next game, which in a rotation can be another family. Likewise the Session describes a finished hand with that hand's own game (`handGame`), not the next one.
5. **On top**: the game name and stage label, the corner links (rules, hint, math, sound, music, leave), dialogue (a hint adds a smaller reminder under it; in Math Mode a sum takes the strip on the player's turn, and the deck is laid out over the felt after an outs answer), chip controls, tells, chips in flight, the rules sheet.

### The rules sheet

`RulesPanel.tsx` opens over the table in three pages, chosen by text links along its top: **The rules** (the rules card's "how a hand goes" and the betting in words from `guide.ts`, beside the hand rankings and any house extras), **Playing it well** (the game's tips and easy mistakes from `guide.ts`), and **This chapter** (how to win it, and the history book). Short pages, so it never becomes a wall of text.

### Motion and sound

- **Cards** are wrapped in `.deal-in`, a CSS animation that runs when the element mounts, starting from the dealer's seat (`--dx`, `--dy`: dealer minus the card's place). Cards are keyed by value, so a card drawn or turned over mounts again and animates; face-up cards also `.flip-in`.
- **Chips** are drawn by `useTableFx`: when a seat's bet goes up (a blind posted, a bet, a call), a `ChipFlight` slides from that seat to the felt in front of it, where `BetChips` in `TableScreen.tsx` shows the round's bet until the round ends. A rival's bet is drawn inside its name plate, beside the plate on the side `betSide()` picks (towards the pot; on small screens the outer side), so it never covers the seat's cards however many it holds; then the bets slide into the pot, and when the hand ends, from the pot to each winner. Antes go straight into the pot. A blind still untouched is labelled ("small blind", "big blind", "blind ante") from `PlayerView.posted`. Your own bet sits just left of your cards (inside `PlayerHand`). The coins in the middle show only once a round has been swept in; the pot's number is always the whole pot, bets in front included, the figure pot limit and Math Mode use. Seat, bet and pot spots are `seatSpot()`, `betSpot()` (where bet chips fly to) and `potSpot()` in `useTableFx.ts`.
- **Living portraits and big pots:** `Rival` (`Scene.tsx`) takes a `RivalLife` (breathing, speaking, shadowed in a scene, the Session's `mood`), drawn with CSS individual-transform properties (`scale` for breathing, `translate` for leaning in) and a `filter` built from `--rb`/`--rs` variables, so the effects combine. `.in-scene` on the table screen dims the room and the felt while a story line plays. The snapshot's `bigPot` drives the flare (`.big-pot-won`, `.big-pot-lost`), the gold summary and the heavier chip flight (`Flight.heavy`). See GAME_DESIGN.md, "Why you care".
- **Sounds** come from the same diff (`useTableFx`, see the table at its top) and play through `sfx()`. The browser only allows audio after a press, so `App` calls `unlock()` on the first one.
- **Music**: `playMusic(src)` fades from one loop to the next. Loops play through Web Audio: the file is decoded once and looped over the exact length given in `src/ui/music.json`, so there is no gap. `TableScreen` plays the stage's `scene.music`, else the chapter's; `App` plays the chapter's on the intro and ending, and silence on the chapter select. Audio rests while the tab is hidden.
- Settings (`sound`, `music`) live in the saved progress (`setOption`). "Music on/off" is a text link on the intro, the table and the ending (`musicLink` in `App.tsx`).
- All motion is off under `prefers-reduced-motion` (end of the "Motion" block in `styles.css`).

## Adding a chapter

1. **Games.** If the game is already in `src/games/catalog.ts` (all RSDP Live games and the six historical ones are), skip this. Otherwise add `src/games/<game>.ts` with a `GameSpec`, its `VariantRules` (at least `awardPortion`) and a scoring function, add a `GameDef` to the catalog with its rules card, add its tips, mistakes and reminders to `src/games/guide.ts`, and add tests like the ones in `test/games.test.ts`.
2. **Chapter data.** Copy the chapter closest to yours (one stage: `northRoad.ts`; several stages: `backRoom.ts`; a rotation: `lastTable.ts`) and change the story, stages, lessons and rivals. Every field is documented in `src/chapters/types.ts`.
3. **Order.** Add it to `CHAPTERS` in `src/chapters/index.ts`, with the chapter it comes `after`.
4. **Check.** `npm test` plays every chapter to the end with a simple player, checks every speaker and teacher exists, and checks every RSDP Live game is still taught somewhere. Then play it in `npm run dev`.
5. **Art.** It works without any. When art arrives, follow [ART.md](ART.md).
6. **Music.** Add a tune for it to `tools/music/pieces.py`, render it, and set `scene: { music: music('<chapter-id>') }` ([MUSIC.md](MUSIC.md)).
7. **Docs.** Add the chapter to [CHAPTERS.md](CHAPTERS.md), its art list to [ART.md](ART.md), its tune to [MUSIC.md](MUSIC.md), and update [ROADMAP.md](ROADMAP.md).

## Story scenes

The Session keeps a queue of scene lines (`SceneLine`: who speaks and what). While the queue isn't empty, nobody acts and the UI shows the line with a Continue chip that calls `advanceScene()`. Lines are queued between hands (moments, stage openings, lessons, levels, the stake, buy-backs, exits, the finale), on a lesson hand's streets, when a tutorial tell shows, and when the player calls out a deal (`accuse()`). Set-up deals (chapter 1's tutorial, the cheats) are built by `arrangeDeck()`, which orders the deck so the engine's deal gives each seat the chosen cards.

**People without a seat.** A line's `who` is normally a rival's id, or `'narration'`. A chapter can also name `bystanders` (id to name): people in the room who talk but hold no seat, like Marcus dealing and Priya on the sofa in the epilogue. Their lines show with their name and light up nobody at the table. A saved table whose waiting scene names someone the chapter no longer has is not resumed (`Session.resume` returns null and the chapter starts fresh), so a change of cast can't break an old save.

## Tests

- `test/straightPoker.test.ts`: chapter 1's deck and hand rankings.
- `test/games.test.ts`: the other historical games' rankings, and every game in the catalog playing whole sittings at the table.
- `test/chapters.test.ts`: every chapter's speakers, teachers and games exist; every RSDP Live game has a lesson; the unlock order; every chapter plays to an end and reaches its last stage.
- `test/practice.test.ts`: the practice list has every RSDP Live game, both Hold'em bettings, every historical game and the three mixed games; every practice table's teacher and speakers sit at it; each one plays hands with nobody knocked out and every dollar accounted for; the lesson checkbox; a broke player buys back in.
- `test/session.test.ts`: many complete games of chapter 1 with seeded dealing (some calling out the dealer at random), checking every dollar after each hand; and a HORSE sitting checking that a finished hand is still described by its own game once the next game is set up.
- `test/rules.test.ts`: every game and betting kind any chapter uses, dealt and bet by its own rules: the deal street by street, every draw round offered, limit bet sizes and the four-bet cap, pot-limit and no-limit ceilings, the agreed limit of 1876, the bring-in card where there is a bring-in and the best hand showing opening where there is none, the age's blind ante and last say in 1876 draw, and no pot-limit or fixed limit before 1900.
- `test/guide.test.ts`: every game has tips, mistakes and reminders that match its own betting rounds; every chapter has its own music loop, on disk and in `music.json`.
- `test/math.test.ts`: Math Mode's sums: outs for flush and straight draws, board cards that help everyone, stud's face-up cards, Omaha's two-card rule, when no question is asked; the "good deal?" fractions and verdicts; the setting and stars being saved.
- `test/story.test.ts`: chapter 1's story beats: the tutorial deal and tell, the stake, catching the cheat, a wrong accusation, the finale; a moment due on a redealt hand still plays.
- `test/save.test.ts`: every chapter saved part-way, through JSON, resumes at the same table and plays on with no money lost; story state survives; a table whose dealer has just left is still picked up; stale saves are refused; progress and table storage, reset, and broken storage; save slots (an old save is slot 1, each slot keeps its own progress, settings and tables, names, clearing one slot leaves the others).
- `test/bots.test.ts`: RSDP's bot knows every game in the catalog and scores the historical ones by their own rankings and decks; tilt; a looser character bets more, a trapper checks, one who never bluffs never does; RSDP's read stops believing a player who always bets; reckless styles losing in chapters 1 and 4; Silas, Delphine and Ezra playing like themselves.
- `test/gamepad.test.ts`: the controller's sense of direction: along a row, straight ahead before nearer-but-sideways, a far corner still reached, nothing that way.
- `test/play.ts` and `test/helpers.ts`: play a chapter with a simple player, clicking through scenes, checking money and summaries after every hand.
- `test/standIns.ts`: stand-in players (station, maniac, aggro, teacher) for `bots.test.ts` and the bot lab.
- `test/drawHabits.ts`: simple draw rules for the test players only; the rivals and hints weigh draws with RSDP's bot.

## Tools

- `tools/bot-lab.ts` (`npx vite-node tools/bot-lab.ts [chapter-id] [hands]`): plays chapters with the stand-ins and prints each rival's play, aggression, folds and bluffs, and how each stand-in did. Use it when tuning a personality (GAME_DESIGN.md, "Is it too easy?").
- `tools/prepare-art.py`, `tools/greenscreen-cutout.py`: preparing art ([ART.md](ART.md)).
- `tools/music/compose.py` and `tools/music/pieces.py`: the chapters' music, written as code and rendered to MP3 loops ([MUSIC.md](MUSIC.md)).
- `tools/trailer/`: the game's trailer, a small Remotion project of its own with its own `package.json` ([TRAILER.md](TRAILER.md)). Not part of the site build; the root `tsconfig.json` leaves it out.
- `npm run test:engine` runs the engine's own tests.

Random numbers: dealing uses the engine's `cryptoRng` in the game. Bots use a seeded generator (`src/bots/random.ts`) and deal a fixed number of finishes per decision (`thinking()` in `personality.ts`), and tests pass a seeded deal so failures can be replayed.
