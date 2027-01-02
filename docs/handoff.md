# Handoff

Last updated 2026-11-09. Read this first in a new session.

## What this is

A voting and results site for the yearly DGG Awards (the destiny.gg community). People sign in with destiny.gg, vote per category on nominees (clips, people, emotes, memes), and at the end the results are revealed live on Destiny's stream.

- **StrawWaffle** runs this rebuild. He is the user in these sessions.
- **rinlux (`RiN_LuX` on DGG)** is the collaborator and co-ran the 2025 site. They want a "cuter" and more condensed voting flow.
- **defeten** wrote the 2025 site and is no longer reachable.

The goal is the 2026 awards. Last year's nominees (`src/data.ts`) are sample data that will be replaced.

## Working agreements

- **Check with StrawWaffle before any fix or feature.** Infrastructure needed to run the site is fine to do. Changes to how the site behaves or looks are not, until he agrees.
- **Remote:** private repo https://github.com/StrawWaffle/dgg-awards (created 2026-11-09). Push `main` there. Keep it private and push nowhere else until privacy questions are settled with rinlux.
- **Test containers** on network `dgga-test` stay running until StrawWaffle says otherwise (the list is under "At a glance"). `dgga-base` runs the original code as the before baseline for screenshot comparisons.
- **Privacy is deferred.** The site is shared only as a private link for now. Don't spend time on it until StrawWaffle says so.
- **Old data doesn't need to keep working** (StrawWaffle, 2026-11-09). 2025 only needs to survive as the static archive. Keep using migrations for schema changes, since that's how the live database updates, but don't spend effort on compatibility with old data or import files. 2026 setup can start from a fresh database.
- **Writing:** apply the `unslop` skill to prose. **UI:** apply the `uncodixify` skill (installed at `~/.claude/skills/uncodixify`, from StrawWaffle's private skills repo).
- **Commit style:** short, sentence-case, past tense ("Added …"), per `AGENTS.md`.
- StrawWaffle uses voice-to-text, so ask when something reads oddly.

## Current state

### At a glance (end of session 2, 2026-11-09)

**Live** (`main` at the drive drafts fix, deployed and pushed):
- **Infrastructure:** the Docker preview behind a Cloudflare tunnel, real destiny.gg sign-in, the stack upgrade (Bun 1.4, Hono, Zod, TS 7), and clips into Cloudflare R2 at 1080p.
- **Admin page:**
  - a left sidebar, dark theme, drag to reorder, and collapsible sections
  - the nominee editor with picture uploads (crop and resize in the browser), clips, data checks and DGG profile cards
  - one Settings form, admin management, vote stats with shared IPs
  - edit history with undo
  - Settings → Backups: download a full backup, restore one, and the status of the hourly backups to Google Drive (see `docs/migration.md`)
  - hiding categories that have votes; export, and import with an automatic database backup
  - links at the bottom left to preview the site (`/preview`), voting and results, and to open the site and the lab
  - at plain `/admin` (the page checks for an admin; the API refuses everyone else), and signing in returns you to the page you came from
  - in the clip section: a preview of the picked window, uploading a video and marking the part to keep, and the library for clips and pictures (rinlux's Drive folder: 46 videos and 11 pictures, 1.5 GB in `/data/library` on the live volume)
- **Voting model:** single pick or ranked per category, ranked counted by instant runoff, and the 2025 double-count bug fixed.
- **The lab** (`/lab`, admins only), where the 2026 voting page and presentation are being tried out:
  - a cozy look after a community destiny.gg skin, light and dark, the hand-drawn look (always on since 2026-11-09), and drifting emote silhouettes in the background
  - music ("black lover", with permission) and a beat map
  - emote reactions, and the big screen with chat characters (a live relay or the simulator)
  - clips, and the results reveal: drawn by hand, rows starting scrambled, and a race for the winner
  - a calmer stage cast, combos in the chat column, and the beat as a shared gust on the background emotes
  - the music button shows the volume while it changes (MMMM, OOOO at a speed that follows the volume, OverRustle at full), on a perceptual volume curve
  - the Results tab is a summary to scroll through after the show: overview, highlights, standings and runoff rounds per award
  - first and second place are revealed together on the big screen, trading the lead before the winner pulls ahead
  - nominees without a built clip play from the source (YouTube, Twitch, Streamable embeds, or a video file)
  - the big screen fills the window and presents in scenes per award: title, a DVD-style nominee menu, the results reveal, and the winner. Clips are lowered in and the music fades out for them. Tabs slide, and background emotes show their colours on hover.

**The live site is set up for the 2026 awards** (2026-11-09). The 2025 test setup was cleared after a backup (Drive `dgg-awards-2026-11-09T20-37Z.db.enc`, and `/data/backups/…-before-2026-setup.db`): its 22 awards, 174 nominees, 9,328 generated votes and 500 generated voters.
- Settings: award year 2026, mode **locked** (the public sees only the front page's countdown and `/2025`; admins preview), voting from **15 December 2026 00:00 UTC** to **26 December 2026 23:59:59 UTC** (both "for now", StrawWaffle).
  - 2026-12-18: those placeholder dates had started while the site was still locked, and the front page said "Voting is open!" while the server refused votes. `Countdown.tsx` now shows "Voting dates are coming soon." when the dates have started but the mode isn't voting. Set the real dates (after New Year's, rinlux) before switching to voting.
- **The 22 awards** are 2025's, with their descriptions, in the same order. **159 draft nominees** came from rinlux's per-award Google Docs in the Drive folder: Ally 4, Antagonist 5, Brainlet 3, Buddy 4, DGGer 123, Drama 6, Employee 5, Frenemy 4, Meme Phrase 3, Yikestiny 2. Each is described as "Draft from rinlux's list". It's in the history as one import, which can be undone.
- **DGGer** is planned in groups: "5 groups of 12, 5 wildcard spots" (Groups A–E, plus "Wildcards, 67 to choose from, top 5 advance"). Each draft's description names its group. The site has no grouped or multi-round voting yet: ask rinlux how it should work.
- The Drive folder's top-level "new links" doc holds two links, not used yet: an r/LivestreamFail post, "Destiny summarizes pro-AI guy's argument" (`reddit.com/r/LivestreamFail/comments/1trj92f/…`), and "Aura edits", a gofile.io folder (`gofile.io/d/kAolxa6X`). Most likely candidates for a meme or clip award, and edits like the "fraze aura edit" already in the library. Ask rinlux what they're for.

**rinlux's answers (2026-11-09):**
- The lab is the direction for 2026. Not much is missing compared with 2025.
- They keep nominees in assorted docs and as clips. They want an import "for backup and restoration": the full backup and restore covers that.
- **No 2025 production data.** Their 2025 recap is a compilation video. The 2025 page stays on the wiki's percentages.
- **The public results may show a tally:** voters and votes per day. No location lookup. Idea: check the results against the DGG census for inconsistencies (backlogged by StrawWaffle, 2026-11-09).
- **Access:** JaydrVernanda and `bing` (StrawWaffle confirmed the name), both in `ADMIN_USERNAMES` since 2026-11-09.
- **Nominees stay private until their award opens** (2026-12-23, branch `nominees-open`): in voting mode `/api/nominees` used to send every shown award, drafts included, and only the vote page left out the closed ones. Now the server sends an award once its window has opened (`shownNow` in `src/lib/rounds.ts`), and showcases only with the results; profiles follow the same rule. Checked with 90 wildcards (rinlux added more than 67): swiped, compared and cast in Firefox.
- **Locking the site before voting:** yes, so they can test, touch up and preview. Done with "locked" plus the countdown.
- **The code is never to be public.**

**rinlux's feedback (2026-11-19), with StrawWaffle's calls.** All of it is built and live (19–20 November; a backup before each deploy in `/data/backups/`). The browser checks for each part are in `tests/visual/out/` (gitignored): `feedback/`, `tools/`, `tutorial/`, `announcer/`, `rounds/`.
- **Timing:** rinlux says it all comes after New Year's, and the dates are theirs to set (2026-11-20: "this is just dates"). rinlux is an admin (RiN_LuX): the rounds' dates in Admin → Rounds, the main vote's (day 12) and the mode in Settings. Nothing opens to the public until the mode is "voting".
- **DGGer in rounds** (rinlux's answers 2026-11-20; all live 2026-11-20, `scripts/set-dgger-rounds.ts` run on live; dates not set yet):
  - **The flow:** days 1–7 the wildcards (top 10 by points, own page) → the top 5, drawn at random into Groups A–E, one each → days 8–11 the group stage (a page per group, rank your top 3, instant runoff) → the top 2 of each group (runoff until two are left, `runoffTop` in `src/lib/voting.ts`) → day 12 the main vote with the final, DGG Chatter of the Year (rank your top 3). Advancing happens only when an admin confirms.
  - **Step 1, live 2026-11-20** (`scripts/split-dgger-groups.ts`, backup `…00-28-47-571Z-before-split-dgger-groups.db`): DGGer's 55 went into `dgger_group_a`–`e` (ranked, 11 each, group name on the award, list numbers to `listNumber`), the blank "12." in Group A (a blank line in rinlux's list) was deleted, and `dgger` stays as the final, empty and ranked. Four history entries; undoing all four was tested.
  - **Rounds** (`src/lib/rounds.ts`, migration 0016): awards have `round`, `opensAt`/`closesAt` (seconds; null follows Settings) and `rankLimit`. While a round is open, only its awards can be voted on (server: `votableNow` in the vote route, 403 otherwise; a ranking over `rankLimit` is 400), awards with no nominees are never open, `/api/config` carries `rounds` when there are any, the front page counts down to the next round ("DGGer wildcards voting opens in…", "…: voting is open!"), the site's stage counts the first round as voting, and the vote page shows only what's open, with a banner for a round.
  - **Admin:** award settings have "Round" and "Rank up to". A new **Rounds** tab sets each round's dates (on all its awards, recorded per award) and advances DGGer (`src/server/advance.ts`, `GET/POST /api/admin/advance`): count → standings with who's through, tie checkboxes, the wildcards' draw with "Draw again" → "Confirm and advance" copies them (one history import entry; undo removes them unless they have votes; refused if already done).
  - A round only counts once it has its own dates (`inARound`): until then its awards vote with the main vote, so an undated round can't hide the other awards. Unit tests: `tests/rounds.test.ts`.
  - `scripts/set-dgger-rounds.ts` puts the wildcards in "DGGer wildcards", the groups in "DGGer group stage" (rank up to 3) and the final at rank up to 3. Dates are set in the Rounds tab.
  - Tested end to end on a copy of live data (`tests/visual/out/rounds/flow.mjs`, gitignored): only the open round shows and others are refused, 4 ranked is refused, both advances through the admin page (groups 11 → 12, final 0 → 10), the main vote then shows the final and not the groups, and undo is refused once the final has votes. 134 unit tests (4 new for `runoffTop`) and 52 API tests pass; the public nominee list snapshot gained the four new fields, nothing else.
  - **Dates:** not set yet. rinlux sets them (see Timing). Main voting is still 15–26 December in Settings; if day 12 is the only main day, those change too.
- **Voting tutorials as steps** (live 2026-11-19, `src/site/VoteTutorial.tsx`): before the first ranked award not voted on, "How ranked voting works": rank four practice emotes, then a made-up count of 100 ballots over three rounds where your #1 goes out first and your vote carries your #2 to the win (half-way line on the bars). Before a points award, "How your top 10 works": swipe, compare, points, with an example of shared points. Each shows only to voters new to that way of voting (rinlux, 2027-01-01; before that, once a visit): a saved vote of that kind counts, DGGer's closed rounds included, and so does having passed it in this browser (localStorage `vote.explained`). Each has Skip / "Got it", and "How does this work?" on every ranked or points award brings it back. Nothing in them is a vote.
- **Announcer videos** (built and deployed 2026-11-19; rinlux's idea, StrawWaffle's design). Migration 0015 adds `categories.announcerKey` (an uploaded file, stored under `announcers/`) and `announcerUrl` (a link: YouTube, Twitch, Streamable or a file); the upload wins if both are set. Admins only: the public nominee list leaves both out.
  - **Admin:** each award's page in the editor has "Announcer video" (collapsed; says Set or None): a preview, upload (`POST /api/admin/announcer`, up to 95 MB, mp4/webm/mov/m4v/mkv, stored as is, so mp4 or webm to be safe), "Remove the upload" (the file is kept, so undo brings it back), and a link field. Both are category updates in the history.
  - **Big screen:** going forward into Results on an award with one plays it over the scene like a clip (music fades). When it ends, or "Close the clip" is pressed, the board shows finished at once (`Board`'s new `instant`; the winner is circled; a runoff award still offers "Run the runoff"). Going back from Winner doesn't replay it; "Play the announcement" in the controls (also the pop-out, command `announce`) does. Awards without one reveal as before.
  - Tested in Firefox (`tests/visual/out/announcer/check.mjs`, gitignored): upload, history, a bad link refused, plays on Results, ends and closed early both show the board, no replay going back, and other awards unchanged. 130 unit and 52 API tests pass.
- **Clip cards flipped** (built): a nominee with a clip plays it when its card is clicked, with a play mark over the picture, and "Pick this" / "Rank this" underneath ("Picked", "Ranked #2 · take out"). Nominees without a clip work as before. `NomineeCard` in `src/site/VotePage.tsx`.
- **Framed quotes link to rustlesearch** (built): `QUOTES` in `scripts/build-chat-review.py` holds each quote's send time to the millisecond, found with `https://api-v2.rustlesearch.dev/anon/search` (username, start_date, end_date, text; send `Origin: https://rustlesearch.dev`). The report has no times. `link` on each quote, e.g. `https://rustlesearch.dev/surrounds?channel=Destinygg&date=2026-03-20T19%3A13%3A00.094Z&username=yusuf`; the surrounds API (`/anon/surrounds?datetime=`) confirmed all six. Shown as "See it in chat ↗" on both chat pages. The chat archive the report came from is `Desktop/dgg/dgg-scs/data/archive/messages/*.parquet` (DuckDB), whose times are mostly to the second only.
- **The year in chat, editable in place** (built). `src/site/ChatEdit.tsx`, `src/server/chat-review.ts`, migration 0014 (`pages` table).
  - The page is served from `pages` (`chat-2026`) once saved, else from `src/archive/chat-2026.json`. So after the first save, **rebuilding the JSON no longer changes the live page**: change it on the page, or delete the row.
  - Move and remove buttons show only on the item under the pointer or being typed in (`.edit-item` / `.item-tools` in `lab.css`), always on touch screens. Bars have them beside the name, chips just above (inside the chip on touch). Testing note: Playwright's element screenshots and mouse moves make an emulated phone stop matching `(hover: none)`; check touch layout before taking them.
  - The admin sidebar has "Year in chat" (under Preview, StrawWaffle, 2026-11-19): it opens `/preview/results/chat-all#edit`, which starts with editing on.
  - Admins see "Edit page" on `/chat` (a bar in the bottom corner) and `/chat/all` (a bar under the header). Every bit of text becomes click-to-type (Enter or clicking away keeps it, Esc puts it back; numbers take "1,234"). Every list (numbers, cards, bars, combos, couples, quotes, links, chips, sections added) gets ↑ ↓ ✕ and "+ Add …" (a blank copy of the last one). Each section and the cover have an empty intro to write in. "+ Add a section" adds a section of cards after Law and order; its cards also show in the story. Emote names are editable under each emote. Save sends the whole page; unsaved changes warn before leaving.
  - The page's own words (headings, notes, the story's start and end) are in `copy` by key once rewritten (`C` in ChatEdit), with the code's text as the default. Story slides point at the card, number or quote they show, so editing a slide edits it everywhere.
  - `PUT /api/admin/chat-review` checks the whole shape (`chatReview` in `src/server/schemas.ts`). History kind `page`: keeps the top-level parts that changed; the History tab lists every changed bit by path ("emotes.cards.1.title"), and undo puts the parts back. New "Pages" filter.
  - The cover line "what N of you did with M million messages" is worked out from the numbers until someone rewrites it.
  - Tested: typecheck, 130 unit tests, 52 API tests, and a Playwright run (`tests/visual/out/feedback/check.mjs` in the main checkout, not in git): edit, add, remove, save, reload, the story, undo, a bad save refused (400) and a signed-out one (401), and the clip cards (play, pick). No API test covers the save yet.

**rinlux's second round of feedback (2026-11-20).** Done (quick wins, 2026-11-20):
- The vote type is the bright chip ("Ranked: rank your top 3", "Ranked: rank as many as you like", "Pick one", "Top 10: points for your favourites"); the "N nominees" chip is gone, and "Voted" is a plain chip.
- The ranked tutorial shows all three rounds at once, with dividers, to scroll through ("Rank them again", "Got it").
- A clip card's "Pick this" is tinted (`.cozy-btn.pick` in `lab.css`).
- The year in chat's "most reacted to" messages keep their links as sent, as live links (`linkify` in `ChatReviewPage.tsx`), instead of "[link]"; Discord images keep "[self-destructed Discord image]", and links found dead get a note (`DEAD` in `scripts/build-chat-review.py`: the Streamable clip, #17, whose caption now says it was taken down). The separate "label ↗" after the caption is gone.
- Big screen: after the announcement video (ended or closed), it moves on to the winner by itself. Going back from the winner to Results shows the board finished at once, for every award.
Done next (2026-11-20, branch `rounds-2`):
- **Previews per round:** the stages are Before voting, Wildcards, Group stage, Final + awards, Voting closed, Results out (`src/lib/previews.ts`, `votingStages`). Rounds are taken in award order (`/api/config` gives `roundNames`, dated or not), and `stageConfig` in `Site.tsx` lays the rounds out around now so the previewed one is open; the vote preview shows only that stage's awards, and an empty award (the final before the groups advance) says so. The site's real stage is "wildcards" or "groups" while that round is open.
- **Profiles in DGGer's groups and final:** a "Profile" button on each card opens the wildcards' destiny.gg card (`MatchCard`, exported from `RankChatters.tsx`). DGGer's award ids moved to `src/lib/dgger.ts` (`isChatterAward`); the public profile route allows them.
- **Clips on the big screen:** while one plays, every character is the MMMM fish (`beforeClip` on each, emotes from chat kept for after) and destiny.gg's emote animations pause (`.clip-on` in `lab.css`). Other platforms' GIF pictures in the chat column still move.
- **YouTube embeds report their end** (`EmbedPlayer` in `ClipPlayer.tsx`: `enablejsapi`, the player API's "listening" message, state 0). rinlux had set a YouTube link as Ally's announcer on live (2026-11-20, a test), which never closed by itself. Twitch and Streamable embeds still can't tell, so they're closed by hand.
- **Simple controls on the big screen** (on by default, remembered per browser as `lab.stage.simple`; "Full controls" / "Simple controls" switch): the award and "Award 3 of 26 · Results", the usual icons, ← and a big "Next: …". Coming into Results starts the reveal by itself (unless there's an announcer video), and a runoff then plays a round every 3 s (2 s after the board). "Full breakdown" stops that and gives the round buttons. Commands `simple` and `breakdown` work from the pop-out too.
- Tested (`tests/visual/out/previews/`, `tests/visual/out/simple/`): every preview stage's front and vote page, the profile dialog, Ally's YouTube announcement ending into the winner, the board revealing by itself, a 10-round runoff stepping by itself with Full breakdown offered, and 61 fish with paused emotes during a clip. 140 unit and 52 API tests pass.
rinlux's answers (2026-11-20) and what was built from them (branch `votes-flow`):
- **Votes save when you move on** (rinlux: locked once submitted, sent when you move on). `VotePage.tsx`: picks are kept in the browser (`vote.picks`, `preview.picks` in a preview) until saved; leaving an award (Next, Skip, the ballot list, Finish) saves its picks first (`go` → `save`), and an error keeps you there. No Cast button for single and ranked awards; the top 10 still casts at the end of its own flow. Finish is your ballot: every award as Saved, Not saved yet or Fill in (each a link back), with "Submit all" for anything pending, or "Sign in to submit your picks" when signed out.
- **Bonus memes is a showcase** (migration 0017, `categories.showcase`; editor: "Shown at the end, not voted on"): never open for voting (`awardOpen`), off the vote page, last on the results page (`ShowcaseSection` in `Summary.tsx`: its video, not autoplaying, and its clips) and last on the big screen (title, then Next plays its video, then Next award; no winner). Its video is the award's announcer field, labelled "Video" for a showcase; the results API sends it for showcases only. Not counted in the results' overview or highlights.
- **Other clips** is a holding area: hide it ("Hide from the site").
- **CSV downloads for admins** (`src/server/export-csv.ts`, links at the top of the Votes tab): `results.csv` (each award best first: place, first choices, points, final-round votes, share, winner) and `ballots.csv` (one row per choice, voters as numbers shuffled per download, no names or times).
- Embeds can be shown without autoplay (`ClipPlayer` `autoPlay={false}` now reaches YouTube, Twitch and Streamable embeds).
- Tested on a copy of live data (`tests/visual/out/votes/`): saving on Next, on a jump and on Finish; a saved award locked; signed out, picks kept and not saved; Bonus memes and Other clips off the vote page and a vote on Bonus memes refused (403); Bonus memes last on the results page and the big screen with its video; both CSVs, and refused signed out. 140 unit and 52 API tests pass (the nominee list snapshot gained `showcase`).
- DuckerZ: rinlux didn't say whether it's voted on; a showcase since 2026-11-23 (StrawWaffle).

Items 9 and 13 (deployed 2026-11-21, commit e6b6649):
- **9, names that are common words.** rinlux: chat types names with autocomplete, capitals and all, so Pizza isn't pizza and HAM isn't ham. In dgg-scs (`C:\Users\<user>\Desktop\dgg\dgg-scs`, commit 2d5f9bd, local only, not pushed): `reports/run.py` `common_word_nicks` keeps a common-word nick that has capitals (marked `exact`) and drops only the all-lower-case ones; `_2_mentions.sql` matches exact nicks case-sensitively (two hash joins, not an OR join, which DuckDB can't hash); chatters' `nick` prefers a spelling with capitals, since Rustlesearch lowercases nicks. 80 names now count (Pizza, Brandon, Josh, EGO, HAM…), 38 still don't (chicken, fish, holy…). Pizza becomes the 15th most tagged; about 88% of its tags open a message, which is how chat addresses someone. Proper names (North, Mike, John, Ice) pick up some noise (North Korea, ICE). Re-run on SAGE in the dgg-scs reports image (`docker build -f Dockerfile.reports`, then `python -I run.py /archive 2026`, about two minutes). The local archive reaches 9 November 22:48, six hours more than the earlier run, so every figure moved a little. Umbraklaw passes Trius on dan's mentions by 3 in those hours, so the "Trius, everywhere" card is now built from the data (2/3, "came 3 short of Umbraklaw on dan's"). The footnotes explain the capitals rule.
- **13, the crowd's dancing.** rinlux found everyone jumping at once jittery. Part of it was a bug: a jump snapped about 16px up in one frame, then floated down. `src/lab/dance.ts` (tested in `tests/dance.test.ts`): jumps rise from the ground in an arc and land with a squash. There are four ways to move to the music, picked under Dancing in the big screen's gear settings (remembered per browser in `lab.stage`): Together on each bar (everyone, each up to 90 ms early or late and to their own height), A few at a time (about 30% each bar; the default), Their own little hops (no beat, every 2.5 to 8.5 s each), Just walking (a small step bounce). Chatting, combos and winners still make them jump in all four. In Firefox on the test container (`tests/visual/out/dance/`), no frame rose more than 6.5px in 40 ms; headless Firefox plays no music, so the beat options are covered by the unit tests only. 148 unit and 52 API tests pass.

**rinlux's third round (2026-11-20), being looked into (2026-11-23):**
- **Clips from chat spikes:** find moments where an emote spikes (OMEGALUL, Dankmemes, LeRuse for a compilation of Destiny "explaining" things; LeRuse is a destiny.gg emote, about 1,200 uses a week) and link each to the VOD. **Built 2026-11-23** as `tools/clip-finder` in dgg-scs (on dgg-scs `main`, pushed 2026-11-23). It writes `data/clip-finder/clips.json`: for OMEGALUL, DANKMEMES, CUTESTINY, DERPSTINY, GODSTINY, REE, YIKESTINY and LeRuse, windows of 30, 60 and 90 s, two lists each (most chatters; stands out most, scaled down when another emote had more), 30 moments per list, at most 2 per stream. Each has the OmniBased VOD link 20 s before its busiest 10 s, the LWOD topic, the other emotes then, a Rustlesearch link and the chat around it. 266 of LWOD's 292 VODs found on OmniBased, 253 pinned to the second; StrawWaffle's screenshot of the 21 September VOD checked out within a few seconds. Chat up to 9 November (the local archive). See its README.
  - **Admin → Clip finder** (deployed 2026-11-23, backup `/data/backups/2026-11-23T05-11-53-408Z-before-deploy.db`; clips.json loaded on live as history entry 25, 1,440 moments; `src/admin/components/ClipFinderTab.tsx`, `src/server/clip-finder.ts`): "Load clips.json" uploads it (`PUT /api/admin/clip-finder`, shape checked by `clipFinderDoc`; refused in the browser when its year isn't the award year). Pick the emote, window and order; each moment plays in the page from the right second, or opens on YouTube or Rustlesearch, with what chat said. Each upload is kept as its own `pages` row (`clips-2026@<built>`); `clips-2026` points at the current one, and only that pointer goes in the history ("Loaded clips.json into Clip finder 2026"), so undo goes back to the previous upload and the History tab stays light. Each moment plays from 10 s, 20 s, 30 s, 1 min or 2 min before it (the YouTube link follows). Tested on `dgga-clips` (port 3800, copy of live data, then reseeded): upload, the start buttons, the three selects, play, phone width, 401 signed out, 400 for a bad file, undo and redo. 148 unit and 52 API tests pass.
  - **Chat time to VOD time, worked out (no hand matching):** the full streams are on YouTube at OmniBased (`UClt_id2lCH-wIFjiMWSMCWA`, "Automated VOD upload from Kick", titles start `YYYY-MM-DD destiny …`, 344 from 2026; chapters from the LWOD spreadsheet in each description). Their length equals Kick's VOD length to the second. Kick's API (`kick.com/api/v2/channels/destiny/videos`, and vyneer's mirror `kapi.vyneer.me/api/v1-web/channels/1772249/videos`) keeps only about 30 days, but destiny.gg chat posts a Broadcast "Destiny is live! AngelThump" 3 to 6 s after Kick's start time, and linkers.ooo has them all (`/api/messages?messageType=Broadcast&search=Destiny is live`, from 7 January). Kick's end time runs about 92 s past the VOD's length, so VOD 0:00 is the start. Pairing live/offline notices and matching length (offline − live − 92 s ≈ VOD length) matched 271 of 344 VODs within 4 minutes (median 3 s). Misses: days with restarts or split VODs, and 1–6 January (no notices on linkers; try our own archive).
  - **The LWOD spreadsheet** (`docs.google.com/spreadsheets/d/1wES1wQTcsk-SIo3Msg0Z97Hm_xYy8qmn8mluOwAf3VU`, from StrawWaffle; public, the xlsx export keeps the links) lists every stream per day: the date links the Spotify episode and the length links the OmniBased YouTube VOD, so split days are listed as separate VODs. The landing page links each month's sheet, and the weekly tabs hold the timestamped topics (the same chapters as the VOD descriptions).
- **awards.destiny.gg in the address bar** (asked 2026-12-23, waiting on Jaydr; today it redirects here): `docs/awards-worker/worker.js` is a Cloudflare Worker for destiny.gg's zone that passes requests through and forwards only our cookies. Tested in miniflare: sign-in, upload, video ranges and the lab's WebSocket. At the same moment as it goes on: the OAuth app's redirect URL and `DGG_REDIRECT` become `https://awards.destiny.gg/oauth`; signing in then works only there. Not during a voting day.
- **Nominee lists stay put while an award is open** (2026-12-23, StrawWaffle): adding, deleting or renaming a nominee in an award people can vote on now answers 423 with why (`src/server/open-awards.ts`), and the editor asks "Do it anyway?" (`okOrAsk` in `queries.ts`, sent as `force`). Undo in the History asks too. Emotes, pictures and the rest never ask. If the list does change, a ranking in progress keeps every answer that still holds (`carryOver` in `src/lab/triage.ts`). Scripts and DGGer's advance aren't asked. Also: the editor takes emote names with dashes (buddy-nutcheck), which it refused to save.
- **Links to DGG Wrapped, and colours that read** (2026-12-23, branch `fit`): chatters' cards link to wrapped.linkers.ooo for those who published theirs. Some pages take 10 s, so `src/server/wrapped.ts` asks in the background (10 s after start, then every 6 h, one at a time) and keeps the answers in `internal.wrapped`; `_huff_`'s is under ihuffduster (`RENAMED` in `src/lib/wrapped.ts`). Light theme: `--muted` darker, header and chip text dark (the blue, coral and green stay), coral as text is `--coral-ink`; flair and team colours as text go through `ink()`. Emotes with an empty title are hidden from screen readers. axe finds nothing on the front page, 2025, how-it-works, swipe and compare, light and dark, 1280 and 390 wide.
- **The ranking fits the window** (2026-12-23, branch `fit`; StrawWaffle had to scroll at 1920x1080): while there's a question, `.rank-fit` (`lab.css`) is exactly the window under the header: one bar, the card, the answers. The notices, title and one-award ballot step aside (`ranking` in `VotePage.tsx`). Cards fill their height through container queries (`HeroCard`, `SideCard`), and matches stay side by side on phones. Measured on 13 screens from 360x640 to 2560x1440: the answers are always in view (a phone on its side scrolls its header away). Also: Gaegu's Korean subsets are out of the stylesheet (4.8 MB to 0.2 MB), the music is fetched when first played, and pages hold their height while loading.
- **Community recap: built 2026-12-23** (branch `recap`; rinlux wanted to put in their own links). Admin → Recap: paste a Reddit, YouTube or X link and its title, author and (YouTube) picture are looked up through the site's oEmbed address (`src/server/recap.ts`, only those fixed hosts are called). It's a showcase award with the id `community_recap` (`src/lib/recap.ts`), made on the first link, so clips, pictures, order, history and backups work as for any nominee; it's left out of the Nominees tab. The big screen shows its entries one by one after the awards, before Bonus memes (`RecapCard`; `target` is the entry on show), and the results page lists them. Back from an award into a showcase now goes to its last scene, not a winner card. Idea for later: posts read aloud with VoiceWorkshop. The original note: before Bonus memes (top Reddit posts on r/destiny and r/daliban, top comment, 2–3 picks; Destiny's most viewed YouTube video; Twitter clips and posts). StrawWaffle's workshop has tools for it (`Desktop/workshop/tools`: `reddit` harvest, `twitter-search` via twscrape on his own account, `youtube-comments-superchats`, `filmot` for captions). Not built.
- **DuckerZ is a showcase** (StrawWaffle, 2026-11-23; ask rinlux later): set on live by a one-off script in the app container, history entry 24 (undo puts it back), backup `/data/backups/2026-11-23T04-31-39-720Z-before-duckerz-showcase.db`. It had no votes.
- The dgg-scs commit 2d5f9bd is pushed (2026-11-23).

**Chat at its busiest, and the big screen (deployed 2026-11-23, backup `/data/backups/2026-11-23T13-18-28-978Z-before-deploy.db`):** destiny.gg chat's records (bots and duplicates left out): 295 messages in one second (Nov 2016; 2026: 264 on election night), 1,657 in 10 s, 4,430 in a minute; 99.9% of seconds under ~25. Real peak files, a replay script and the numbers: dgg-scs `data/chat-peaks/` (gitignored; README). Fed through the big screen's aggregator at up to 10× (~2,600/s): at most ~11 ms per 250 ms tick, summaries ≤ 11 KB, 2–6 µs a message, so the server side holds. The browser only gets capped summaries. **Replay real chat** (big screen → gear → Advanced → Chat from): five of those moments (`src/archive/chat-peaks/`, admin-only `/api/lab/replay/:id`, list in `src/lab/replays.ts`) through the same aggregator at 1×, 2×, 4× or 10×, starting 45 s in (just before each file's busiest minute), then looping. Headless Chromium held 60 fps at 10×. **To do:** a rehearsal on the stream PC through OBS (StrawWaffle: not yet, he's busy on it), watching fps and raising "Characters at most"; omnichat's own throughput can't be tested ahead.

**DGGer shown by its final (rinlux, PR #1; merged and deployed 2026-12-04, merge commit 7984124, no database backup since nothing on the server changed):** once the final (`dgger`) has nominees, the results page and the big screen present DGGer by the final only (`splitEarlierRounds` in `src/lib/dgger.ts`). Before that, everything shows as before.
- **Results page** (`Summary.tsx`): the wildcards and Groups A–E leave the side list, the overview and the highlights. Under the final's runoff, "The road to the final: the wildcards and the groups" (closed at first) shows each round's top 10 with a chip on whoever advanced and where: "To Group C" from the wildcards, "To the final" from a group (found by id in the next round, since advancing copies the nominee).
- **Big screen** (`Stage.tsx`, `StageControls.tsx`): the show leaves them out. On the final (or an earlier round), "Show the wildcards and groups" / "Skip the wildcards and groups" puts them back in their usual place, staying on the award on show (a hidden one gives way to the final's title). Remembered per browser as `lab.stage.earlier`; command `earlier` from the pop-out too.
- Tested: typecheck, 152 unit tests (new `tests/dgger.test.ts`), and Playwright on `dgga-dgger` (port 3900, a seeded database with made-up wildcards, groups and a final from the 2025 DGGer nominees): 22 awards in the side list and on the big screen (28 with the earlier rounds), the toggle, the pop-out state, a reload, simple and full controls, no page errors. API tests not run (no API change; the full test stack isn't set up on this machine).

**Error reports, new builds, and the big screen surviving a reload (branch `resilience`, fast-forwarded and deployed 2026-12-06 as 4d08e4a, live build f4d9fbaa853e; no database backup, since nothing on the server's data changed and this PC can't reach the server; ideas taken from the "Anything Else? club" overlay):**
- **Page errors reach the server log.** `src/lib/clientErrors.ts` (site and admin) sends uncaught errors and rejections, at most 6 per page load, to `POST /api/client-error` (`src/server/routes/client.ts`, schema `clientError`). The server writes one `[client-error] {…}` line to the container log, at most 60 a minute from everyone together: message, page, screen size, the page's build and the server's. No IP address; the browser only when Settings → Privacy → `recordAgent` is on. Read them with `docker logs dgga-awards-app-1 | grep client-error`. The container log is lost with each deploy, so they're also kept in `/data/logs/client-errors.jsonl` (`src/server/error-log.ts`; never the browser; past 2 MB it becomes `.1` and a new one starts).
- **Results before the reveal** (2026-12-28, asked by voters; what to show is rinlux's call): `/results` shows only who went through from DGGer's wildcards and groups, once each has closed, plus the visitor's own votes (`src/site/RoundResults.tsx`, `GET /api/vote/rounds`). Votes and places never leave the server before the full results after the show, and those who went through are listed in ballot order. `closedRounds()` in `src/lib/round-results.ts` is the only gate: an allowlist of the wildcards and groups, never the final or another award. Advancing copies people in their round's own order (`inListOrder` in `src/lib/dgger.ts`), so the final's list doesn't give away who won each group.
- **The front page says what's voted on when** (2026-12-23): `votingSteps()` in `src/lib/rounds.ts`, shown by `Steps` in `Countdown.tsx`, in Miami days. DGGer's groups are listed a line a day. The voting page's banner names today's group and the next one. Previews keep the real dates and move the clock (`SiteConfig.clock`, `stageConfig()`), and the group stage's vote preview shows one group at a time with a switch. A chatter's card on the vote page shows their destiny.gg bio when the nominee has no description. Profiles are kept 6 h on the server and 5 min in browsers; a nominee can update theirs from the account menu (`POST /api/me/profile/refresh`, once every ten minutes, offered to nominees of DGGer votes open or still to come), and an old copy is used while destiny.gg can't be reached. A nominee without a bio or signature gets a number on their name in the header. Profiles are saved in `/data/cache/dgg-profiles.json`, so they outlive deploys, and the groups' and final's are fetched ahead (`startProfiles` in `src/server/dgg-profile.ts`). The main vote closes at the end of 8 January (rinlux, 2026-12-23; the Reddit post says the 7th).
- **Admin → Votes** (2026-12-23): Standings (everyone in an award, with the wildcards' cut) and whole ballots. `GET /api/admin/votes` answers `{ total, ballots }`, 50 a page, with `filter_name` (part of a name), `filter_award`, `filter_nominee`, `filter_ip`, `filter_uid`.
- **Effects must not return a scroll call:** newer Chrome's `scrollTo` returns a promise, which React then calls as the cleanup, and the page goes blank (fixed in `Summary.tsx`, 2026-12-23).
- **Open pages pick up a new build.** `GET /api/version` answers a hash of `src` and `bun.lock` (`src/server/version.ts`), the same across restarts of the same code. `src/lib/version.ts` checks it every minute and when the tab comes back into view. The site reloads on its next page change (`pickUpUpdate()` in `Site.tsx`; vote picks are kept in the browser, so nothing is lost). The big screen reloads on its next scene change, except while the music plays or in full screen (both need a click to come back). The admin page never reloads itself (an editor may hold unsaved work).
- **The big screen comes back where it was.** Before, the award, scene and reveal were plain React state, so F5, OBS refreshing its source or a crash restarted the show at the first award's title. Now `lab.stage.show` in localStorage keeps the award (by id), scene, rows revealed, runoff round and real/simulated votes; a reload within 12 hours returns there. A board that was all in comes back finished; one not started (or part way) starts again as on arrival, so an announcer video or the simple controls' reveal still play. The winner scene comes back without its cheer. The chat feed choice is remembered too (`lab.stage.feed`). The crowd starts fresh.
- Tested: typecheck, 153 unit tests, 52 API tests on `dgga-res` (port 3950), and Playwright in Firefox (`tests/visual/out/resume/check.mjs`, not in git): award 5's results, all revealed, survive a reload finished; a faked newer build reloads on the next scene change and lands on Winner; a thrown error shows up in the server log.
- Test setup changes: `dgga-mock` now listens on host port **8795** (dgg-against-malaria's API took 8790), so app containers need `DGG_AUTHORIZE_ORIGIN=http://localhost:8795`. `dgga-mock` and `dgga-files` were recreated with the repo's new folder (`C:\Users\Nicol\Desktop\dgg\strawwaffle\dgg-awards`).

**Riding out failed loads, setup links, and stats() (branch `sturdy`, fast-forwarded and deployed 2026-12-06 as 5df11cf, live build 09770f3ec189; no database backup, nothing in the data changed):**
- **The big screen's data.** `loadResults` (`Results.tsx`) and the nominee list (`Scenes.tsx`) now throw on a failed answer instead of reading it as empty. Before, a 5xx while the big screen loaded (a deploy restarting the server) made it pick **simulated votes** (no votes seen) or present awards without pictures and clips, and a failure after that showed "No awards to present." for good. Now both are tried again (`retry()` in `src/lib/retry.ts`: 1, 2, 4, 8 s, then every 15 s) with "Couldn't load the awards. Trying again in n s…" in the scene's place meanwhile.
- **The site's settings and sign-in** (`/api/config`, `/api/me` in `Site.tsx`) are tried again on a dropped connection or 5xx for about a minute (`fetchRetry`), instead of carrying on as signed out at once.
- **Pictures.** `RetryImg` (`src/lab/RetryImg.tsx`) tries a failed picture again 1, 3 and 9 s later, then gives way to the nominee's emote on the big screen (`Picture` in `Scenes.tsx`) or to the empty box elsewhere. Used on the big screen, the results summary and the vote cards. The cast's propeller hat tries once more.
- **destiny.gg's emotes.css** (`src/lib/emoteSheet.ts`, site and admin): if PEPE isn't drawn once the page has loaded, the sheet is asked for again every 30 s, at most 20 times. It checks the drawn emote because Firefox gives a failed sheet an empty `sheet` object.
- **Setup links.** On stream the big screen is a normal browser window that OBS captures (the presenter clicks the controls in the camera slot; the pop-out talks over a BroadcastChannel, so it only reaches windows of the same browser, not an OBS browser source). A setup can travel as a link: Settings → "Copy link to this setup" copies e.g. `/preview/lab?bare=1&chat=off&feed=omnichat&votes=real&simple=on&frame=off#stage`, to share with another admin, set up a second PC or bookmark for stream night; where the clipboard is refused, the link shows in a box to copy by hand. `bare=1` hides the site header (full screen without the browser's, which keeps window capture simple), `chat=on|off` the chat column, `feed=omnichat|dgg|sim|replay|gum`, `votes=real|simulated`, `simple=on|off`, `frame=on|off`. They're read as the page loads (the address is tidied right after) and kept as if picked by hand; `votes` wins over a resumed show's.
- **`stats()`** in the console (dev tools on the presenter's window): build, whether a newer one waits, award, scene, rows revealed, runoff round, votes, feed, chat connection, the cast's numbers (fps, characters, messages a second), clip, music, full screen, simple controls, and the loading note.
- Tested: typecheck, 155 unit tests (new `tests/retry.test.ts`), 52 API tests on `dgga-sturdy` (port 3960, volume `dgga-sturdy-data`), and Playwright in Firefox (`tests/visual/out/sturdy/check.mjs`, not in git): results failing twice show the note, then the real show with real votes; every picture failing once ends with all 10 loaded (8 through a retry); emotes.css failing once is back 30 s later; the address settings apply, the copy button builds the matching link, and `stats()` answers.

**Five emotes that looped wrongly (branch `emote-chains`, deployed 2026-12-30 as ba62b71; no database backup, nothing in the data changed):** `loopSheet()` copied hover rules that only stop an emote, so PARDNER, YEEHAW, PepoPunch and SideEye stood still. Those are now skipped. A hover rule with an endless part keeps its own counts (KYSNOW's intro kept sliding its strip; also Sippy, SNAP, MALARKEY, HACKERMAN). PARDNER's draw, pause and reload are joined into one animation, for any emote built that way. Tested: typecheck, 231 unit tests (not the API tests), and frames in headless Chrome against the live emotes.css, before and after.

**Emotes that keep looping, rainbow tier-5 names, no boxes in the cast (branch `emotes`, fast-forwarded and deployed 2026-12-06 as b3b25eb, live build e9d27b9c50f5, live `/api/emote-loops.css` built from destiny.gg's sheet; no database backup, nothing in the data changed):**
- **Emotes loop for good** (StrawWaffle, after the club overlay). destiny.gg's `emotes.css` plays many emotes a set number of times, often once, and keeps an endless version for `:hover` (WEEWOO, AYAYA, widepeepoHappy…); before, those played once on our pages and stood still. `GET /api/emote-loops.css` (`src/server/lab/emote-loops.ts`, built by `loopSheet()` in `src/lib/emoteLoops.ts`) takes each `.emote.NAME:hover` rule and applies it without the hover, as `html .emote.NAME.NAME` so it wins over the sheet's own rules, plus one rule making every other emote animation repeat. The server fetches emotes.css at start and every 6 hours (the CDN sends no CORS header, so pages can't read its rules themselves); until then, the repeat rule alone. Pages add the link from `keepEmoteSheet()`. **Played once, as in chat:** `PLAY_ONCE` = GODSTINY, CAUGHT, GIGACHAD (the club's list, StrawWaffle's pick). `loopRepeating` in `Emote.tsx` stays as a fallback and skips them too. GODSTINY shows no animation on our pages with or without this (seen in Firefox and Chromium); not looked into further.
- **Tier-5 names are a rainbow**, as destiny.gg chat draws them (`cdn.destiny.gg/flairs/flairs.css`, `rainbowColor` in flairs.json): `.nick-flair42` in `lab.css`, a gradient moving through the letters, lighter in the dark theme, still for reduced motion. The cast's name label now holds the name in its own span, since the label's background would cover a rainbow drawn through the letters. The chat relay shows Anything Else?'s subscriber flairs (flair33/26/24/22/32) as destiny.gg's tiers (`SAME_AS` in `chat-aggregator.ts`), so Anything Else? tier 5 is a rainbow too.
- **No boxes in the cast.** Picture emotes (Kick, YouTube) are checked as they arrive (`checkShape` in `Emote.tsx`): over 80% of the edge pixels solid makes one "boxy", and the cast doesn't wear it (`setEmote` keeps the old one; a newcomer gets chat's top emote, or PEPE). One found boxy after someone put it on is swapped then. Pictures from hosts without CORS (YouTube's, probably) can't be read and are left as they are; Kick's and 7TV's can.
- Tested: typecheck, 159 unit tests (new `tests/emote-loops.test.ts`, a tier test in `tests/lab-chat.test.ts`), 52 API tests on `dgga-emotes` (port 3970, volume `dgga-emotes-data`), and Playwright (`tests/visual/out/emotes/`, not in git): the live sheet gives 96 rules; WEEWOO, AYAYA and widepeepoHappy loop with their hover animation while GIGACHAD and CAUGHT run once (without the new sheet WEEWOO and AYAYA ran once, in both Firefox and Chromium); with every Kick emote served as a solid square, none of 46 cast members wore one; tier-5 names read in light and dark.

**Reports from the chat archive (2026-12-15, ops #172, plan step 5).** The clip finder and the year-in-review report now run as jobs on StrawWaffle's chat archive (stack `dgg-archive`, its `reports` service; code in the dgg-archive repo, `reports/jobs.py`, and the clip finder moved there from dgg-scs as `tools/clip-finder`). The site reaches it on the Docker network `dgg-archive-chat` as `http://dgg-archive-reports:8000` with its own key (`ARCHIVE_JOBS_URL`, `ARCHIVE_JOBS_KEY`; on the server the key is the Komodo secret variable `ARCHIVE_JOB_KEY_AWARDS`, also in the archive's `JOB_KEYS`). The archive runs one job at a time and keeps each result; asking again returns the stored one until the nightly build changes that year's chat.
- **Admin → Clip finder → "Build from the chat archive"** asks for a new clips.json (`POST /api/admin/clip-finder/build`). The tab polls `GET …/build` every 3 s and shows the job's state and its last log line; the first poll after it's done loads the result like an upload (same `clips-2026@<built>` page, history entry "Clip finder 2026, from the chat archive", so undo works). `clips-2026-build` remembers the job, so it loads even if nobody kept the tab open. A full 2026 run took 2½ minutes on the archive: 298 streams, 283 pinned by a "Destiny is live" notice, chat to the night before. "Load clips.json" still works for a file built by hand.
- **Year in review:** `docker exec dgg-awards-app-1 bun scripts/year-review.ts 2026 > yir-2026.json`, then `scripts/build-chat-review.py` as before. Not in the admin page (the chat page is hand-picked and edited in place, so a new report changes nothing on its own).
- Code: `src/server/archive-jobs.ts` (the client, errors worded for admins), `src/server/clip-finder.ts` (`startClipBuild`, `clipBuild`), `tests/archive-jobs.test.ts`. Locally, `docker network create dgg-archive-chat` once before `docker compose up`. Tested on `dgga-jobs` (port 3900) against a stand-in archive (`dgga-fakearchive`, alias `dgg-archive-reports`) serving the real 2026 result: 401 signed out, the running state, the load, History, phone width; typecheck and 162 unit tests.

**The big screen's destiny.gg chat comes through the chat archive (2026-12-15, ops #172, plan step 6).** The "destiny.gg chat" source in `src/server/lab/chat-relay.ts` connects to the archive's relay (`ARCHIVE_CHAT_URL`, by default `ws://dgg-archive-relay:8000/ws` on `dgg-archive-chat`): the same frames from the archive's own destiny.gg connection, measured a median 0.85 s (at most about 2 s) behind chat, with a NAMES first. When the relay refuses or drops before it has been up 5 s, the source switches to `wss://chat.destiny.gg/ws` at once and goes back to the relay after 5 minutes; the status line names which one it's reading ("destiny.gg chat (through the chat archive)" or "destiny.gg chat"). `ARCHIVE_CHAT_URL=off` reads destiny.gg directly. Omnichat is unchanged and still borrows this source when it's down. Test: `tests/chat-relay.test.ts` (a refusing relay falls back; an answering one is read).

**Reviewers (2026-12-18, StrawWaffle).** A role for people who try the site out without managing it. Added in Admin → Admins → "Add a reviewer" (name search, Remove, in the History tab with undo). StrawWaffle chose: the vote previews, the year in chat (reading, not editing) and the lab; not the real results.
- `users.reviewer` (migration 0018). `verifyReviewerSession` (`src/lib/auth.ts`) and `requireReviewer` (`src/server/middleware.ts`) pass admins and reviewers. Reviewers get `GET /api/admin/nominees` and `/api/admin/dgg-profile/:name` (registered before `.use(requireAdmin)` in `routes/admin.ts`), the `/api/lab/*` routes and `/api/chat-review?preview=1`. Everything else under `/api/admin`, and `/api/vote/results` and `/api/vote/tally` with `?preview=1`, stay admin-only. `GET /api/admin/reviewers`, `PATCH /api/admin/reviewer` (`{ uid, reviewer }`); `/api/me` carries `reviewer`.
- Site: `canPreview(me)` (`src/lib/previews.ts`) decides previews, the lab and the admin nominee list. The user menu shows a Reviewer chip and "Preview the site" (`/preview`) instead of the admin links; the preview menu hides "Admin page". The results preview and the big screen run on simulated votes for reviewers (`realVotes` on `ResultsPage`, `LabPage`, `Stage`; the pop-out's votes select hides "Real votes").
- Fixed on the way: role history entries now keep the `uid` (`record` dropped it as unchanged), so undoing "Made admin" works again; older entries are found by name.
- Tested: typecheck, 164 unit tests, 53 API tests (new: "reviewers see the previews and the lab, nothing else of the admin side") on `dgga-reviewer` (port 3980), and Playwright (scratchpad, not in git): as a reviewer on a locked site, the front page, `/preview`, the vote preview with nominees, the results preview with simulated votes and no switch, the year in chat, the lab and big screen (simulated, no load errors), `/admin` refused, the user menu; a plain voter gets "Previews are for admins and reviewers."; the Admins tab lists the reviewer; an admin still has the real/simulated switch.

**DGGer's dates for 2026, one group a day, and advancing by itself (2026-12-18, rinlux and StrawWaffle).** rinlux's plan: the wildcards on 23 Dec, then Groups A–E one a day on 26–30 Dec; the main vote and the final about a week in early January (first week clear, maybe the second; rinlux is asking crispy), then the reveal on stream. Days run midnight to midnight **Miami time** (StrawWaffle).
- **Miami time in the admin page:** every date field in Settings and Rounds is entered and shown in America/New_York, whatever the browser's zone, with the admin's own zone in the hint (`src/lib/zoned.ts`, tested in `tests/zoned.test.ts`, also across daylight saving). A closing time of 23:59 saves as 23:59:59. The public pages still show visitors their own time.
- **An award a day in a round:** Rounds → each round with more than one award has "Each award on its own dates" (`PATCH /api/admin/award-dates`, recorded per award) and "One a day from the first" (fills the rest from the first award's day, 00:00–23:59). `src/lib/rounds.ts`: `roundsOf` keeps each award's `windows` when they differ; the round counts as open only while one of them is (`roundNow`), the front page says "<award>: voting is open!" with that award's close (`openPart`), and between them counts down to the next (`nextOpening`). The vote page already showed only what's open.
- **Advancing by itself** (`src/server/auto-advance.ts`, started in `src/index.tsx`): every minute, in voting mode, once the wildcards' close has passed (or the last group's), and every award counted has ballots, it advances with **everyone tied at the cut let through** (StrawWaffle's rule): the wildcards are drawn one per group, with any extra drawn into a group that then has two (`picksWithTies` in `src/lib/dgger.ts`); each group's top 2 and ties go to the final. History shows it by "Automatic", labelled "…, automatically" (", with everyone tied at the cut" when a tie let more through). Each step runs once (`internal.autoAdvanced.<step>` in the configuration table; `internal.` keys never reach `getConfig` or `/api/config`), so an undo isn't redone; it also stands down if an admin advanced by hand first. Advancing by hand in Rounds still works and still settles ties by picking.
- **Before voting opens on the 23rd:** set the January dates in Settings (the placeholder 15–26 Dec would otherwise open every other award on 24–25 Dec, when no round is open), set the wildcards' and groups' dates in Rounds, then switch the mode to voting.
- Tested: typecheck, 175 unit tests (new `tests/zoned.test.ts`, `tests/advance-ties.test.ts`, windows in `tests/rounds.test.ts`), 53 API tests on `dgga-rounds` (port 3990), and `tests/auto-advance.check.ts` end to end on an empty `dgga-rounds` (about 3 minutes; it waits for the timer): a tie for 5th sends 6 wildcards on, each group with 1 or 2; History says "Automatic"; nothing `internal.` in `/api/config`; an undo isn't redone after 70 s; with a group a day only the open one takes votes (403 for the next) and `/api/config` lists 5 windows; when the last group closes, the final gets each group's top 2. Playwright with the browser in Europe/Oslo: "26 Dec 00:00" saves as 05:00 UTC, one a day fills 26–30 Dec 00:00–23:59, and the front page names the open group and counts down to its close.

**Still open:**
- **Re-run the clip finder close to the awards**, so the last weeks of the year are in it: Admin → Clip finder → "Build from the chat archive" (see "Reports from the chat archive" below). No PC or upload needed any more.
- ~~How DGGer's groups and wildcards should vote~~: answered 2026-11-20, see "DGGer in rounds".
- The test containers had all stopped (Docker restarted around 2026-11-15); started again 2026-11-19. If they're down, `docker start` them by name.
- Nothing from rinlux's 2026-11-19 list is waiting on us. Next for DGGer: rinlux sets the dates, and an admin advances after each round.
- ~~**Simulated results**~~: on the results preview and the big screen (see "Previews by stage").
- ~~The new voting page~~: done, the site is one page now (see "One site").
- ~~The public tally~~: done, on the results page.

**Waiting on rinlux (2026-11-23):** the rounds' and main vote's dates; whether DuckerZ as a showcase is right; whether to leave out common names that now match (North, Mike, John, Ice) in the year in chat.

**Not started (2026-11-23):** the community recap (decide showcase per platform or one award, and whether to use StrawWaffle's twitter-search on his own account); an "Add as nominee" button on clip finder moments (StrawWaffle hasn't said yes or no).

**Ideas from StrawWaffle, not built (some need rinlux's say):**
- **Roles:** presentation mode for an allowlist (the stream screen, admins included; the lab's chat relay is admins-only for now), moderators or editors with fewer rights, and letting chosen people preview pages.
- **Site lock:** the site behind sign-in, with a countdown to voting.
- **Where voters are:** an IP lookup, asking, or browser location. A privacy question for rinlux.
- **The drawn look:** drawn outlines on buttons, scribbled icons, an arrow at the winner, and "boiling" only at moments if the constant boil is too busy.
- **Archive:** wait for the full 2025 votes; the wiki has only percentages.

**Next, roughly in StrawWaffle's order:**
1. ~~Bring the lab's voting page and presentation into the real site~~: done 2026-11-09 (see "One site").
2. Re-check the double-count fix against the original code (`dgga-base`), and against the real 2025 votes if they turn up.
3. Smaller items:
   - re-pull emotes from the DGG CDN
   - a privacy page (deferred until StrawWaffle lifts it)
   - a bot-vote comparison
   - precompute results when voting closes (scale)
   - ~~a "Remove clip" button in the editor~~: done 2026-11-10

**Deploying (what was done each time):**
- Back up the live database first: `VACUUM INTO /data/backups/<time>-before-deploy.db` inside `dgg-awards-app-1`. Imports also make their own backups there, and the newest 20 are kept.
- **2026-12-18 (reviewer role and rounds, 2784a12):** deployed from the deck-assistant session, which owns HomeServer access: backup `/data/backups/2026-12-18T18-45-37-416Z-before-deploy.db` (integrity_check ok, 18 migrations), taken with `VACUUM INTO` in a one-off app container through Komodo's RunStackService, then `main` fast-forwarded and pushed; the live database has 19 migrations. The `dev` account on HomeServer can't reach the rootful Docker that runs the site, and sudo isn't handed to this project's sessions: run one-off commands on the server through `H:\repos\deck-assistant\.assistant\scripts\komodo_api.sh` or RunStackService, or ask the deck-assistant session. Checked afterwards: `/`, `/api/config`, `/admin`, `/preview` 200; `/api/admin/checks`, `/api/admin/reviewers`, `/api/admin/nominees`, `/api/lab/emotes`, and PATCH `/api/admin/reviewer` and `/api/admin/award-dates` 401 signed out; no `internal.` keys in `/api/config`. Still to do in the admin page: January dates in Settings, the wildcards' and groups' dates in Rounds, then voting mode.
- Push `main` (since 2026-11-25 Komodo deploys it on the server through a GitHub webhook; before that it was `docker compose --profile tunnel up -d --build app` on StrawWaffle's PC), then check `/`, `/api/config`, `/lab`, `/admin` (200), `/api/admin/checks` and `/api/lab/emotes` (401), and `/signin` (to destiny.gg).

**Worktrees:** none; all merged ones were removed on 2026-11-09.

**Test containers**, on network `dgga-test`, all kept running:

| Name | Port | What it is |
|---|---|---|
| `dgga-mock` | 8790 | the destiny.gg login stand-in |
| `dgga-files` | – | nginx serving `tests/fixtures` (`sample.mp4` for clip builds) |
| `dgga-base` | 3100 | the original 2025 code |
| `dgga-new` | 3200 | an older build under test |
| `dgga-main` | 3400 | an old live image, from before the editor. Rebuild it, or ignore it. |
| `dgga-review` | 3500 | used for the admin work (`dgga:review`) |
| `dgga-lab` | 3600 | the latest lab build (`dgga:lab`, same as live) |
| `dgga-feedback` | 3700 | the 2026-11-20 build (`dgga:feedback`) on a copy of live data (volume `dgga-feedback-data`), set up as day 1 of the DGGer wildcards; `ADMIN_USERNAMES=Tester,StrawWaffle`. The API tests reseed it. |

**Browser testing without the T3 preview** (it hung this session): Playwright in Docker (`mcr.microsoft.com/playwright:v1.56.1-noble`) on network `dgga-test`, signing in through the mock as in `tests/visual/capture.mjs`.
- Plain Chromium there has no H.264, so test clip playback in Playwright's Firefox.
- To build a test clip, PATCH a nominee to `url: http://dgga-files/sample.mp4`, `linkType: video-file`, `clipStart: 0`, `clipEnd: 3`, then POST `/api/admin/clip`.

### Running preview

| | |
|---|---|
| Site | https://dgg-awards.strawwaffle.dev |
| Clips | https://dgg-awards-media.strawwaffle.dev (R2 bucket `dgg-awards-media`) |
| Local | http://localhost:3000 (pages load, but sign-in only works on the tunnel URL) |

- **Clips are 1080p** (since 2026-11-09). yt-dlp's precise cut encodes once, and the result is only repackaged if it's already H.264/AAC, ≤1080p and ≤~4 Mbps. Otherwise it's re-encoded once (CRF 21, capped at 4 Mbps). A typical 15 s clip is ~4 MB at ~2.1 Mbps. Peter Miller (Ally) has a test clip from StrawWaffle, built at the old 720p setting; press **Rebuild clip** to get 1080p.
- **R2 cost:** StrawWaffle wants to stay on the free tier. As of 2026-11, the free tier is 10 GB storage, 1M writes and 10M reads a month, and bandwidth is always free. The estimate for 2026 is ~1–2 GB and ~2M reads at worst, before Cloudflare's cache. Quality doesn't affect cost. A payment method is on file, so StrawWaffle was advised to set up a Cloudflare usage notification. Separate presenter-only or mobile versions were considered and not needed. Revisit only if usage grows.

- **Sign-in is real destiny.gg OAuth** (switched 2026-11-09, verified by StrawWaffle signing in and reaching `/admin`). The app is registered on the DGG account StrawWaffle set up for this, with the redirect `https://dgg-awards.strawwaffle.dev/oauth`. The credentials are only in `.env` (gitignored). `DGG_CLIENT_SECRET` contains `$`, so it's wrapped in single quotes there, which stops Compose from expanding it.
- Docker Compose runs `app` (Bun, with SQLite in `/data`: a bind mount on the server via `AWARDS_DATA`, the `awards_data` volume locally) and `tunnel` (cloudflared, profile `tunnel`). The `dgg-oauth` stand-in (profile `mock-auth`) is no longer run on the live stack. It's kept for local and test use, see `tests/`. Its `dgg-awards-login` Cloudflare route has been deleted.
- Cloudflare dashboard route: `dgg-awards` → `http://app:3000`.
- It's set up for 2026 and **locked** (see "At a glance"). Admins switch modes under Settings in `/admin`.
- `ADMIN_USERNAMES` in `.env` has StrawWaffle, RiN_LuX, JaydrVernanda and bing. Anyone on that list becomes admin when they sign in.
- **Admins by destiny.gg user id** (branch `admin-ids`, 2026-12-19, not deployed): `ADMIN_DGG_USER_IDS` (comma-separated `userId`s from `/api/userinfo`, the "uid" on Admin → Admins) replaces `ADMIN_USERNAMES`, because a freed name could be taken by someone else. While it's empty the names still count and the log warns; once it's set the names are ignored (`src/server/env-admins.ts`). Admins already flagged in the database stay admins either way, so nobody is locked out by the deploy. To switch: copy the four uids from Admin → Admins into `ADMIN_DGG_USER_IDS` in the Komodo stack's `.env`, then remove `ADMIN_USERNAMES`. Same branch: the OAuth `state` cookie is now HttpOnly (and Secure in production, SameSite=Lax, 10 minutes, cleared after sign-in); no page script read it.
- Crawlers and AI indexing are blocked through `robots.txt` (with 25 AI bots named), a meta robots tag and an `X-Robots-Tag` header on images. Cloudflare's "Block AI bots" toggle was suggested but not confirmed as turned on.
- The live site is shared with rinlux for review (the lab included).

### Commands

```bash
docker compose --profile tunnel up -d --build
docker compose exec app bun scripts/seed.ts --mode voting                          # replaces nominees and ALL votes
docker compose exec app bun scripts/seed.ts --mode reviewing --fake-votes 500
MSYS_NO_PATHCONV=1 docker compose exec app bun scripts/make-admin.ts --db /data/sqlite.db --username <name>
```

In Git Bash, `MSYS_NO_PATHCONV=1` is needed or `/data/...` gets rewritten into a Windows path. Bun isn't installed on the host, so everything runs in Docker.

### Git history

- The first commit after "Initial commit" is `Imported dgga25 source from recovered zip`: the original code, unchanged. Diff against it to see everything we changed. The zip itself is archived on Google Drive (`DGG Awards backups/archive/dgga25-original-source.zip`, see "The original 2025 zip").
- Everything since is on `main` (`git log --oneline`). Each feature step is one or a few commits with detailed messages.

### First infrastructure changes to the original

These were the first changes. The routes have since moved to `src/server/` (Hono).

- `src/routes/signin.ts`: sends `code_challenge_method=S256`, which destiny.gg's guide lists as required. Not yet tested against the real destiny.gg. Also adds the optional `DGG_AUTHORIZE_ORIGIN` for when the browser and server reach the login provider at different addresses.
- `src/routes/oauth.ts`: the `ADMIN_USERNAMES` allowlist.
- `src/index.tsx`: `/Media/*` serves `src/media` first, then falls back to `MEDIA_URL`. Also adds `/robots.txt`.
- `src/index.html` and `src/admin.html`: meta robots tag.
- New: `scripts/migrate.ts`, `scripts/seed.ts`, `Dockerfile`, `.dockerignore`, `compose.yaml`, `.gitattributes` and `dev/dgg-oauth/server.mjs` (copied from DGG-Radio).

## How the old site works (findings)

- **Stack:** Bun (server and bundler), React 19, Tailwind 4, Radix UI, TanStack Query, Drizzle ORM on SQLite. About 8 route files in `src/routes`. StrawWaffle wants to keep this stack.
- **Login:** destiny.gg's custom OAuth. It isn't standard PKCE: the challenge is `base64(sha256hex(verifier + sha256hex(secret)))`. DGG-Radio's `docs/research/dgg-oauth-netlify.md` documents the protocol. Sessions are signed cookies that last a week.
- **Bot defense already in place:** every vote stores a snapshot of the session (`CF-Connecting-IP`, user agent). The admin Votes tab filters by voter or IP and lists addresses shared by several voters. Users' DGG account creation dates are stored.
- **Modes:** `locked`, `voting`, `idle`, `reviewing`, plus start and end times in the `configuration` table.
- **The zip is older than the version used on stream.** On stream there was click-to-reveal per nominee and a "Reveal all but last three" button (transcript 4:39). The zip has neither, only a single per-category "Reveal" that unblurs nominees one by one. Those features have to be rebuilt. Newest file in the zip: 2026-01-03.
- **Dead hosts:** `cdn.dgg.events`, `dgg.events` and `git.defeten.com` (the original repo). No Wayback Machine copies exist. All 88 images in `data.ts` are in `src/media`.
- The sidebar that tracks your position was never finished (`todo.md`).
- `PossibleLink` (`src/components/util.tsx`) already sets `target="_blank"`, yet on stream the ↗ arrow didn't open a new tab on left click. Not investigated.
- Results bars are drawn at `percentage / 1.6` height, which doesn't match the visualization principles below.

## Admin pass (2026-11-09, deployed)

StrawWaffle asked for a visual pass over the admin page and whether everything there was needed, then approved steps 1–5:

1. **Management tab removed.** Its add-category and add-nominee forms duplicated the editor, and its nominee form still asked for a "Video ID". The JSON import box went with it.
   - **The server routes stay:** `POST /api/admin/import`, `/category` and `/nominee` (form posts). The API tests use the last two for setup.
   - **Import is pending rinlux:** StrawWaffle will ask what format they use now, and whether they need an import. Either keep the route or build a new one for that format, then drop the old routes.
2. **Settings** (was Configuration) is one form: mode, voting opens and closes (`datetime-local` in the browser's time zone, no more Unix seconds), award year and default voting style. `PATCH /api/admin/settings` now also takes `startTime`, `endTime` and `viewingMode`. `POST /api/admin/config` stays because the screenshot script and `dgga-base` use it.
3. **Editor and layout:**
   - The tabs are underlined instead of pills, the padding matches the header, and the header shows the award year from settings instead of a hard-coded 2025.
   - The category list shows full titles, with the error and warning counts on a second line.
   - Delete nominee moved from each row into the open form. The disabled button is plain grey (the faded green looked broken), and the thumbnail upload is a button.
   - The editor stacks on narrow screens.
4. **Votes:**
   - Totals: voters, ballots, people signed in; ballots per category and per day (UTC); addresses shared by several voters.
   - The vote list is a table with names and titles. Clicking a voter or an IP filters by it, and the voter filter takes a name or a uid.
   - Endpoints: `GET /api/admin/stats`, and `GET /api/admin/votes` now returns `name`, `categoryTitle`, `optionTitle` and `ip` instead of the session snapshot. It also takes `filter_name`.
5. **Admins** (was Users): lists the admins only, with a name search to add more and a Remove button.
   - You can't remove yourself or anyone in `ADMIN_USERNAMES`, because sign-in would make them admin again.
   - `GET /api/admin/users` returns the admins, or with `?q=` up to 20 name matches. Each comes with `fromEnv`. `PATCH /api/admin/user` takes `{uid, admin}`; a bare uid still makes someone admin.

Tests: typecheck, 78 unit tests and 38 API tests pass, with both snapshots unchanged. New API tests cover user search, vote names and filters, the stats and the settings window. Screenshots were checked at 1440, 1024 and 390 px wide. Built and running as `dgga-review` (port 3500, image `dgga:review`), a container just for this branch.

### Second round: quality-of-life (StrawWaffle asked for these after the first round)

- **Sidebar instead of the header and tabs.** The page sections, the preview links, the theme switch and the signed-in name are all in a left sidebar that collapses to an icon rail (remembered). On narrow screens it turns into a bar at the top. The open section is kept in the address (`#votes`), so a reload stays on it.
- **Dark theme:** system, light or dark, switched in the sidebar and remembered per browser. `src/admin/admin.css` turns Tailwind's neutral scale around under the `admin-dark` class on `<html>` and moves the accents to lighter shades, so the components need no `dark:` classes. This affects the admin page only.
- **Drag to reorder** categories and nominees, by the dotted handle (or from the keyboard: focus the handle, Space, arrow keys, Space). It uses `@dnd-kit`.
  - Migration 0005 adds `position` to categories and options, backfilled from the old insertion order. It was checked on a copy of an existing database, and the order was unchanged.
  - New items go last. The public site, the results and the editor all follow the order.
  - `PUT /api/admin/categories/order` and `/nominees/order`.
  - `position` isn't sent in the API, so the public JSON and both snapshots are unchanged.
- **Collapsible sections, remembered per browser:** Category settings; a nominee's Details, Clip and destiny.gg profile; and every table on the Votes tab. On wide screens the category list stays in view while the nominees scroll, with its own scrollbar.
- `useStored` (`src/admin/useStored.ts`) is the localStorage hook behind all of this. It is wrapped so that blocked storage just means nothing is remembered.
- Tested: typecheck, 78 unit tests and 39 API tests (a new one covers reordering) pass. Screenshots were checked in light, dark, collapsed and phone width. A real mouse drag and a keyboard drag in Playwright both saved and survived a reload.

### Third round: edit history and clearer sections (StrawWaffle asked 2026-11-09)

- **Sections read as toggles now.** The title is a shaded bar that says Show or Hide. Open content sits under the bar, or hangs off a line from it inside forms, so it's clear what each bar folds.
- **Edit history** (`src/server/history.ts`, table `history`, migration 0006):
  - **What's recorded:** every admin change, with who, when, and before and after:
    - nominees and categories: add, edit, delete
    - settings, including the old config form
    - admin granted or removed
    - drag reorders
    - thumbnail picks and uploads
    - finished clip builds (by "Server")
    - imports
  - Edits keep only the fields that changed. Deletes keep the whole row (a category with its nominees). Each entry also has a label ("Zee · Ally of the Year") that still reads right after a rename or delete.
  - **Undo:** `POST /api/admin/history/:id/undo`. It puts the old values back, restores a delete or removes a create, and is itself an entry (`revertOf`), so it can be undone too.
    - It refuses with 409 and the fields if they were edited again since; `force: true` undoes anyway. It also refuses a second undo of the same entry.
    - Admin undo follows the same rules as the Admins tab: not yourself, and not anyone in ADMIN_USERNAMES.
    - Imports can't be undone. A restored category comes back without its votes, because votes are deleted with it.
  - **Files are kept now.** Replaced and deleted clip and thumbnail files are no longer deleted, so undo can bring them back. Their names are versioned, so nothing is overwritten. Unused files could be swept up after the awards; at ~4 MB a clip this is far inside the R2 free tier.
  - **Where it shows:** a History section in the sidebar (filter by kind, 50 a page), "History of this category" under category settings, and History in each nominee's form. Every entry opens to a before/after table.
  - **Not atomic.** The entry is written just after the change. A crash between the two would lose the entry but not the change.
  - **Already true before this work:** a nominee with votes can't be deleted, because the database refuses. The editor shows the server error.
- Tests: typecheck, 78 unit tests and 40 API tests pass, with both snapshots unchanged. A new test covers recording, undo, conflicts, forced undo, restoring a delete and settings. The clip test now checks that undoing a thumbnail pick brings the old one back. In the browser, Undo on a reorder put the old order back.

### 2025 results from the wiki

StrawWaffle pointed out that the wiki has the confirmed 2025 results: https://wiki.destiny.gg/view/Destiny_Awards. They are copied into `docs/2025-results-wiki.md`. It has winners and percentages, but **no vote counts**.
- Every category read word for word adds to 100%, including those with nominees in two categories. That argues against the live site having double-counted.
- **Except Omegalul, which adds to 125.02% on the page.** Its winner shows Godstiny's 45.98%, so it's most likely a copy slip on the wiki; the real figure would be 20.96%. Ask RiN_LuX. Details are in the doc.
- **For the archive (feature 8):** this is enough for winners and percentages, but not counts. Whether to build the archive from it is StrawWaffle's call.

### Fourth round: StrawWaffle's follow-ups on the history (2026-11-09, deployed)

- **Hiding categories** (migration 0007, `categories.hidden`):
  - A category with votes can't be deleted (409). Hide it instead. Hidden categories leave the public site, the results and the nominee checks, and votes for them are refused. Their nominees and votes are kept.
  - A nominee with votes can't be deleted either. That used to fail with a database error; it now answers 409 with a message.
  - In the editor, the button reads "Hide from the site" or "Show on the site". A hidden category is crossed out in the list, and Delete is disabled with an explanation. Hiding is in the history, so it can be undone.
- **Export:** `GET /api/admin/export` downloads every category and nominee, hidden ones included, with finished clip and thumbnail keys. It's in Settings → Data.
- **Import** reads the export format (Settings → Data, or `POST /api/admin/import`).
  - Ids that already exist are refused up front, so nothing is half imported.
  - Before each import the whole database is copied to `/data/backups/<time>-before-import.db`, keeping the newest 20. It uses `VACUUM INTO`, which gives a consistent copy while the site is in use.
  - **Imports can be undone now:** undo removes the imported categories (unless they've been voted on), and undoing that puts them back.
- **Archive: wait for the full 2025 data** (StrawWaffle). Don't build it from the wiki percentages.
- Tests: 42 API tests pass, with both snapshots unchanged. New ones cover hiding, the delete guards, and an export → import → undo → redo round trip.

### Nominee pictures (deployed 2026-11-09)

StrawWaffle asked for image uploads where relevant, kept at full size, with optional cropping and resizing in the browser.
- **One picture per nominee:** `thumbnailKey`, shown on the card and as the clip's thumbnail.
  - The public card (`Option.tsx`) now shows it even without a clip, falling back to the old `imageId` file. Until now an uploaded picture only showed with a clip.
  - The old "Image file" box moved under the picture, as "Image file from the code (older nominees)".
- **Editor:** a Picture section with a preview, where it came from (an upload or a clip frame), "Upload a (new) picture" and "Remove picture". The Clip section keeps "Use this frame as the picture" and lost its own upload button.
- **Cropping** (`PictureCropper.tsx`, browser only) is offered for stills:
  - shape: square (as on the site's cards), 4:3, 16:9 or no crop
  - drag to position, zoom 1–4×
  - size: full, 1200, 800 or 400 px on the longest side
  - "Upload as it is" skips it. JPEG stays JPEG (quality 0.92); anything else becomes PNG to keep transparency. Animated GIF, PNG and WebP skip the dialog.
- **Server** (`thumbnailFromUpload` in `src/server/clips.ts`):
  - The type is sniffed from the bytes (the browser's label can lie). Files must be at most 5 MB and 8000 px a side, and ffprobe must be able to read them.
  - JPEG is re-saved at full quality without metadata, which drops phone photos' location. Still PNG and WebP become lossless PNG. Animated files are kept byte for byte.
  - It used to turn everything into a 640 px JPEG.
  - `DELETE /api/admin/thumbnail` removes the picture. That's in the history and can be undone, and the file is kept.
- **Tests:**
  - New API checks: a fake PNG is refused, a GIF is stored byte for byte with the right type, and remove plus undo work.
  - In Chromium and Firefox, a dragged and zoomed square crop was stored at exactly the size the dialog showed, and a GIF went up without the dialog.
  - 42 API tests pass, with both snapshots unchanged.

### The drawn look (lab, deployed 2026-11-09)

StrawWaffle: part of what makes the skin cute is its drawn buttons and details. Could the presentation get a scribbly look (results, drawn frames around videos)? Researched, then prototyped in the lab.
- **Research: what exists.**
  - **Rough.js** 4.6.6 (MIT, under 9 kB) draws sketchy shapes and paths in SVG or canvas, with hatched fills and a seed for repeatable wobble. Excalidraw's look comes from it.
  - **Rough Notation** 0.5.1 (MIT, about 3 kB) draws animated hand-drawn underlines, circles, boxes and highlights around page elements, and can sequence them.
  - **roughViz** and **chart.xkcd** are complete sketchy chart libraries. They're quicker to start with but less control; roughViz's author says they're "not for absolute precision". Drawing bars ourselves with Rough.js keeps the article's rules (sorted, from zero, labelled).
  - **perfect-freehand** gives pen-pressure strokes. It's for real drawing, so not needed here.
  - **SVG filters** (`feTurbulence` plus `feDisplacementMap`) make anything wobble, and shuffling the filter's seed gives "boiling" lines. The lab does the boil with Rough.js seeds instead, so only the frame wobbles, never the video or text inside.
  - **Handwriting fonts** (OFL, through Fontsource): Gaegu (chosen), Patrick Hand, Kalam.
- **Prototype** (`src/lab/sketch.tsx`, `Results.tsx`):
  - A pencil button in the header switched the drawn look on and off. **Removed 2026-11-09 (StrawWaffle): the drawn look is always on.**
  - `Sketch` draws a wobbly, doubled, rounded hand-drawn frame around anything. It can boil (redrawn at 8 fps with 3 seeds; off for reduced motion) and draw itself in. It's used round the big-screen stage and its award sign.
  - **The Results tab** (new) uses the admin results preview.
    - The bars are hatched by hand, sorted, from zero, labelled with name, count and share, with the total shown. The winner is cross-hatched in coral.
    - Revealing goes from last place up ("Reveal next", **"Reveal all but the last three"**, "Reveal everything"). Each bar draws itself in, its numbers count up in Gaegu, and unrevealed rows are pencilled dashes.
    - The winner's name gets circled by hand, with a CHEERSTINY and Klappa burst. The title is underlined by hand.
    - With the drawn look off, the bars are plain and the winner is highlighted.
  - **Voting:** the picked nominee gets a box drawn round it.
  - Checked in light and dark with no console errors.
- **Ideas not built yet:** drawn outlines on buttons (the skin's own detail); scribbled hand-drawn icons in place of the radix ones; a drawn arrow pointing at the winner; "boiling" only at moments (the winner) and still otherwise, if the constant boil is too busy.

### Lab polish (2026-11-09, deployed)

StrawWaffle's notes after trying the lab:
- **Bars draw like a pen, slowly.** Each draws its outline first (0.9 s), then scribbles its hatching in from left to right; Rough.js draws the fill as one path of strokes in order. Longer bars take longer (up to 3.2 s). Bars revealed together draw one after another from the bottom, 1.6 s apart. Numbers count up as their bar starts, the rows still waiting keep their pencilled dashes, and the winner's circle and cheer wait for their bar.
- **One music button.** It shows Listening while the music is audible and MMMM when muted, with a speaker icon on hover. The volume slider stays. Muting keeps the track playing silently, so the visuals keep dancing.
- **4/4 beats.** The analysis now finds which beat is the "one" by bass on each of the four positions (147 against 98 to 127, so beat 0) and stores `downbeat` in the beat map. On the stage and the sound check, characters jump on the one and do a small squash-bob on the other beats. The live analyser counts its beats in fours, but can't know which is the one.
- **Transitions.** Characters walk on from a side edge, fading in, and walk off the nearest edge, fading out, when they leave (making room, after a minute of silence, or on a feed change). The award sign and clips pop in with a small overshoot. All of it is off for reduced motion.
- **Clips are in the lab now** (`ClipPlayer.tsx`). The clip sits in a boiling hand-drawn frame, plays once without looping, and links to the full source at the start time. The music ducks to a fifth while it plays.
  - Voting cards with a built clip get a "▶ Clip" button over the picture (a separate button, not nested in the card), which opens it in a dialog.
  - The big screen has "Play a clip", which shows a random built clip on the stage with the characters in front. It closes itself after the clip ends.
- **Checked:** clips play in Firefox. Plain Chromium (the test browser) has no H.264 (error 4), unlike real Chrome and Edge.
- **Drifting silhouettes.** The backdrop emotes float slowly right and up like leaves on a breeze, swaying and turning, and wrap round at the edges. They sway up to half again more with the bass, and stay still for reduced motion. Also fixed: they were bunched on the right, because the `.emote` base rule (`position: relative`, later in the file) overrode their `position: absolute`. Measured: evenly spread across the window, and 38 of 40 moved within 3 s.

### Lab polish, round 2 (2026-11-09, deployed)

StrawWaffle's notes after the last deploy, built:
- **Results drawn like a person would** (`Results.tsx`, rewritten).
  - Each bar's hatching is scribbled in from left to right through a growing clip; the hatching is drawn once at full width. Then the box is drawn round it with a pen stroke.
  - **The longest bar so far fills the width**, so earlier bars squish as bigger ones arrive, live, while the bigger one is still being drawn. The box follows its bar.
  - **The winner's race:** it shoots to 90% of the runner-up (1.1 s), creeps to 104% (2.8 s), then finishes quickly (0.9 s). Measured on the sample: 73, 91 … 98, 103 (the runner-up starts shrinking), 105, 108, 134, 135.
  - **Scrambled start:** the rows begin in a shuffled order, seeded by the award id, so the preview and the stream match. Reveals still go from last place up. A finished row slides (0.7 s) into its ranked place among the finished ones at the top, ending fully sorted.
  - Reveals queue one at a time: about 1.1–2 s of scribble, 0.65 s of box, 0.9 s pause. "Start over" replaces the board.
- **Stage cast changes gently.**
  - Arrivals are paced at 2 a second (a token bucket). Each new character walks from an edge to a random spot, then wanders.
  - Nobody is sent off within 12 s of arriving. If the stage is full and nobody has been there long enough, a new chatter isn't shown.
  - Measured: 7 of 49 characters near an edge, instead of most of them.
- **Combos in the chat column**, as destiny.gg shows them: the emote, "N×", and "HITS", or "C-C-C-COMBO" from 5. A running combo counts up in place.
  - The aggregator now also reports combos that ended within a window (`ended`), which were lost before.
  - The simulator makes combos real runs of back-to-back messages.
  - The column shows 2 character lines per quarter second (8 a second) and keeps 60 lines, so it can be read.
- **Volume:** while the volume changes (held slider, and 1.2 s after), the music button shows MMMM under 10%, otherwise OOOO animating at 0–150% speed with the slider (`Emote` takes a `rate`). The slider is now loudness as heard: gain = slider³ (−18 dB at half, −60 dB at 10%; sources suggested powers of 3–4, a square was too gentle at the low end). Saved volumes from before are moved so the music stays as loud (`curve` in the saved prefs).
- **Background emotes:** the beat is now one shared gust in screen directions (right and a little up, harder on the one) with a spring back, applied before each emote's own turn. Each one keeps a gentle sway of its own.

### Lab polish, round 3 (2026-11-09, deployed)

StrawWaffle's notes, built:
- **Music button:** OverRustle at full volume, OOOO at 0–200% speed. The emotes slide up in and out as they change (`SwapEmote` in `MusicBar.tsx`).
- **Background emotes:** the one under the pointer fades to its colours and back. The backdrop takes no pointer events, so it's a distance check each frame.
- **Voting:** the Klappa burst draws above the cards (`z-40` on the burst layer).
- **Tabs** slide sideways in the direction of the tab. The old page stays mounted while it slides out.
- **Big screen fills the window** below the top bar. The presenter's controls are a panel over its bottom edge, and the chat column is a toggle in the top bar (remembered, `lab.chat`).
- **Clips on the big screen:**
  - lowered in from the top to just above the controls, and raised away after
  - the cast walks out of its way, left or right, and sits still: no hops, no newcomers, no leaving and no speech bubbles
  - characters already out still change emote when they send a new one
  - the music now fades out completely during a clip (it used to drop to a fifth)
- **Presenting in scenes** (`Scenes.tsx`, driven from the big screen's controls). Each award goes through four scenes, and after the winner comes the next award's title:
  1. **Title:** the award's name and description, big; the cast roams.
  2. **Nominees:** a DVD-style menu. The highlighted nominee (arrow keys or the pointer) plays its clip silently in its tile, and Enter or a click plays it properly, lowered in.
  3. **Results:** the results tab's reveal (`Board`, now exported from `Results.tsx` with `onFinished`), with Reveal next and Reveal all.
  4. **Winner:** their picture, votes, "Play it again" and "Cheer again". Everyone claps as it opens.
  - From the Nominees scene on, the cast keeps to the sides of what's in the middle, and newcomers walk straight to the sides. Back and Next step through, the numbered steps jump, and a dropdown picks the award. The data is the admin results preview joined to `/api/nominees`.
- **Later change (deployed): the cast roams around a scene instead of parking.** Outside clips, characters keep wandering anywhere the scene's box doesn't cover: beside it, and in the rows below it. Anyone in a covered row who walks into its band turns back, and newcomers in those rows stay on the side they came in from. The box is measured each frame from layout offsets (`boxIn`, which ignores the lowering animation), so the areas follow the scene's size and the chat column opening or closing. Each character's own size (scaled, plus a hop) counts. Only a clip still sends everyone to the sides to sit still.
- **Fixed: the "Characters at most" limit.** A verified message gave its sender a character past the limit, and lowering the limit didn't send anyone off. Now both respect it, and extras leave a few at a time.
- **Clip controls** are our own in the lab look: play, a seek bar, the time, sound and full screen. They hide 2 s after the pointer stops while playing.

### The Results tab as a summary (2026-11-09, deployed)

The big screen does the live reveal now, so the lab's Results tab became a page to read through after the show (`Summary.tsx`). It's built from `/api/vote/results` alone (no server change):
- **Overview:** awards, ballots cast, the closest race and the biggest win (in points of the votes counted), and a top three of closest races, biggest wins and most votes. Each links down to its award.
- **A side list** of every award with its winner, sticky, marking the one on screen.
- **Each award:** the winner with picture, votes, share of first choices and how far they won by, and their clip; the full standings with bars that grow as the award scrolls into view, and a clip button per nominee.
- **Ranked awards:** the margin is from the final runoff round, and a collapsible table shows every round's counts, who went out, and ballots with no choices left.
- The old reveal page (`Results()`) is gone; `Results.tsx` keeps the `Board` the big screen uses.
- Not included, since it needs rinlux's say: overall unique voters and votes per day (the admin stats have them). Ballots cast is the sum over awards.

### First and second revealed together (2026-11-09, deployed)

On the big screen's results scene, the last two rows go together (`duelPlan` in `Results.tsx`). One "Reveal next" starts both once only they are left. Their bars grow side by side and swap the lead five times over about 5 s (six lead changes measured), level at the end of the race. Then the runner-up stops at its count while the winner pulls ahead to its own. The sway is small enough that neither bar shrinks. Both bars keep the plain colour and hatching until the race is over, and only then does the winner turn coral and cross-hatched and get circled. This replaced the winner's solo race against the runner-up.

### Clips that haven't been built play from the source (2026-11-09, deployed)

In the lab (voting, big screen, results summary), a nominee without a built clip now plays its source link in the platform's own player:
- **YouTube** (`youtube-nocookie.com`) starts and ends at the clip's times, from `clipStart`/`clipEnd` or the link's own timestamp.
- **Twitch** clips and VODs (a VOD starts at the clip's start). Twitch requires the page's hostname as `parent`, so that's passed in.
- **Streamable** plays from the start.
- A **direct video file** plays in our own player, limited to the clip's part with a media fragment (`#t=start,end`).
- Kick, X, Reddit and YouTube "clip" links have no embeddable player, so they still need a built clip.
- `embedUrl()` in `src/lib/links.ts` (unit-tested) builds the URLs, and `nomineeClip()` in `src/lab/ClipPlayer.tsx` picks a built clip first, then an embed. Embeds use the platform's own controls. We can't tell when one ends, so the music stays faded out while it's open, and on the big screen it's closed by hand.
- With the sample data, 68 nominees now have something to play on the summary.
- **For rinlux, before this reaches the real site:** an embed loads YouTube or Twitch in visitors' browsers (the no-cookie YouTube domain is used), which is a privacy point.

### The admin page at plain /admin (2026-11-09, deployed)

StrawWaffle saw what looked like being signed out after every deploy. Sessions were never the problem: they live in the database and are signed with the fixed `AUTH_SECRET`, and a session from 06:33 was still valid after about ten deploys. The admin page lived at a random `/admin/<code>` address made fresh at each start (from the 2025 code, security through obscurity), so open tabs and bookmarks got a 404 after a deploy. StrawWaffle chose plain `/admin`:
- Bun serves the admin page at `/admin` to anyone, like the lab. The page asks `/api/me` and shows the admin UI only to admins. Others get a short sign-in or "not an admin" note. That's a courtesy: the protection is the server, which refuses every `/api/admin` request from non-admins, as it always did.
- Old `/admin/<code>` addresses redirect to `/admin`.
- The only thing given up is that anyone can download the admin page's JavaScript (labels and route names, no data).
- The API tests now check the admin API instead of the old redirect (42 pass).
- **Signing in returns you to where you were:** `/signin?next=/admin` (the admin page and the lab use it) keeps the path in a short-lived cookie and redirects there after destiny.gg. `safeNext()` in `routes/auth.ts` only allows paths on this site (`//…`, `https://…`, backslashes and control characters go to `/`), so it can't be used as an open redirect. Covered by an API test (43 now).

### Clip preview, video upload and the video library (2026-11-09, deployed)

rinlux asked to preview the window they pick before building, to check the timecodes. Under the clip start and end in the nominee editor (`ClipPreview.tsx`):
- **"Preview the clip"** plays the source from the start to the end, using the times as typed, before saving. **"Check the ending"** plays the last 5 s, to check the cut.
- It uses `embedUrl()` for YouTube (stops at the end) and Twitch VODs (start only, so it says to watch for the cut), and a media fragment for direct video files (stops at the end).
- Twitch clips and Streamable are already cut, so the times don't apply to them.
- Kick, X and Reddit can't be embedded: it says to build the clip and check that, as before. Channels, profiles and pages show nothing.
- If the times change while it's open, it says so, and "Play the clip again" plays the new window.
- Tested in the browser: YouTube 30–45 s and its ending 40–45 s, a Twitch VOD's ending at 45 s, the Kick note, and a video file in Firefox.

**Uploading a video you already have** (same branch). rinlux keeps clips in a Google Drive folder, one subfolder per award: MP4s of about 7–39 MB, most needing some trimming. At the top of the clip section, the "Upload a video…" button (`ClipUpload.tsx`; a button since 2026-12-29, as rinlux had missed the file field), with "Remove clip" beside it and "Build clip" (from the link) under it:
- Pick a file and it plays right there, from the computer (nothing is sent yet). Pause and press "Start here" and "End here" (0.1 s steps). "Preview the clip" plays the marked part and stops at the end, and "Check the ending" plays its last 5 s.
- "Upload and make the clip" sends it in one request with a progress bar. The limit is 95 MB, since the tunnel refuses requests over 100 MB, so chunking wasn't needed for these files. MP4, MOV, MKV and WebM are accepted.
- `POST /api/admin/clip/upload`, then `enqueueUpload()` in `clips.ts`. The file waits in `uploads/` next to the database (on its volume) with a small job file, so a restart picks it up again. The usual queue builds it: cut with an encode when trimmed (frame-exact), repackaged when whole and already fitting, then stored, thumbnailed and recorded in the history like a built clip. The upload is deleted afterwards. At most 180 s.
- **Also changed for all clips:** a failed new clip no longer hides a working one. Status goes back to ready with the error beside it ("The new clip failed: … The previous clip is still in use."). It used to switch to failed and the old clip vanished from the site.
- Tested: an API test (whole file, cut 1–3 s is smaller, refusals, a mark past the end keeps the working clip; 44 pass) and in Firefox (marks 0:01–0:03.5, the preview stopped at 3.5, the upload built a 2.52 s H.264 clip, and `uploads/` was empty after).
- **The video library** (same branch). StrawWaffle asked to bring rinlux's whole Drive folder in, so they can work from the admin page:
  - `scripts/import-drive.py <folder-id> <library-dir>` copies a public Drive folder, keeping its folders and skipping Google Docs and files already there (so it can be run again). It's run in a `python:3.12-slim` container with gdown, against the data volume (`/data/library`).
  - **Imported to live 2026-11-09:** all 57 files (46 videos in 13 folders, 11 pictures). Drive refused some downloads at first ("too many accesses"). The script now pauses and retries, and a later run picked up the rest. The copy is also in the session scratchpad. To add new files later, run the script against the live volume (`dgg-awards_awards_data`).
  - The 2025 folder is `1EtYiAUl7ifEwLDlDncTTheA2c9uGqpiU`: 46 videos and 11 pictures in folders mostly named after awards, plus 11 "new links" Google Docs that weren't copied.
  - `src/server/library.ts` lists the library and resolves paths, refusing anything outside it. Admin routes: `GET /api/admin/library`, `GET /api/admin/library/file?path=` (byte ranges, `Cache-Control: private`), and `POST /api/admin/clip/library` (`{categoryId, id, path, start, end}`).
  - In the editor's clip section, "From the library…" lists the videos by folder, with the award's own folder first (matched loosely on the award's title). A picked video goes into the same mark, preview and make steps. The job is marked `keep`, so the library copy stays after the build.
  - The library is on the server's data volume only, never in the public bucket. Files are not matched to nominees automatically, because their names describe moments, not nominees.
  - Tested by an API test (`tests/run.sh` copies the sample video into the container's library first): the listing, private ranged serving, traversal refused, non-admins refused, a 1–3 s clip, and the file kept.
- Not done: picking straight from Google Drive in the browser (use the import script instead). The site still loses its clip briefly while a rebuild is pending, as before.

### Pictures from the library (2026-11-09, deployed)

The Picture section has "From the library…" too: the library's pictures by folder, with the award's own folder first (`useLibrary()` and `sameAward()` are shared in `editor/library.ts`).
- Animated ones (GIF, animated WebP or PNG, up to 5 MB) go up as they are. Stills open in the cropper.
- The cropper now hides "Upload as it is" when the server wouldn't take the file unchanged: AVIF (3 in the library), or over 5 MB (one 7.8 MB JPEG). Instead it converts: AVIF and JPEG come out as JPEG, others as PNG. If the result is still over 5 MB, it says to pick a smaller size.
- Tested in the browser on the live library's files: an AVIF converted and set as the picture, the 7.8 MB JPEG converted at full size under 5 MB, and the GIF went straight up.

### Full backups, restore and Google Drive (2026-11-09, deployed)

StrawWaffle wanted the live database safe, a proper full export and import, and off-site backups to Google Drive (easier to share than R2, and a next maintainer won't have his R2). The guide is `docs/migration.md`.
- **Settings → Backups** in the admin page:
  - "Download a full backup": the whole database as a `.db` file (`GET /api/admin/backup`, from `snapshotDatabase()`: a `VACUUM INTO` copy without `sessions` and `states`).
  - "Restore from a backup": a `.db`, or an encrypted `.db.enc` with an optional password (`POST /api/admin/backup/restore`, `restoreDatabase()`). The backup's migrations must match the site's; an older one is refused with a pointer to the guide. The current database is copied to `/data/backups/` first. Every table but `sessions`/`states` is replaced in one transaction. Sessions stay, minus any whose account isn't in the backup.
  - The off-site status (last database and media runs) and "Back up now".
- **Off-site, hourly** (`src/server/backups.ts`, started in `src/index.tsx`): it encrypts (`src/lib/backup-crypto.ts`: gzip, then AES-256-GCM with a PBKDF2-SHA256 key from `BACKUP_PASSWORD`, 600k rounds) and uploads with rclone to `gdrive:DGG Awards backups/database/`.
  - Kept: every copy for 2 days, then one a day for 60 days (`src/lib/backup-names.ts`).
  - Once a day it copies media (R2, or the local media folder) to `…/media/`, unencrypted, since it's public anyway.
  - Status is in `/data/backups/offsite.json`.
- rclone 1.68.2 is in the image (pinned, checksum-checked). Its Drive remote comes from `RCLONE_CONFIG_GDRIVE_*` in `.env`, with scope `drive.file`, so it only sees its own files.
- **Set up 2026-11-09** with StrawWaffle's Google account (15 GB). The token and `BACKUP_PASSWORD` are in the live `.env` only. StrawWaffle keeps the password in his password manager. Backups can't be restored without it.
- `scripts/backup-decrypt.ts` decrypts a Drive backup without the site.
- **Live since 2026-11-09 18:54 UTC.** The first database backup (268 KB) and media copy (2 files) are on Drive.
- **Migration tested** by following `docs/migration.md` from the Drive folder alone. A new volume got the newest backup (decrypted with the script) and the media copied from Drive, then ran with local storage and no R2. It came back with the same 22 awards and 174 nominees as live, 9,328 votes and 502 users, and the clip played from local files. The test copy and volume were deleted.
- `idleTimeout: 120` on the server: Bun's 10 s default cut off "Back up now".
- Tested:
  - unit tests (`tests/backup.test.ts`: encryption round trip, wrong password, damage, the keeping rule)
  - an API test (download, restore plain and encrypted, refusals)
  - end to end against Drive in a test folder, since deleted: the backup uploaded, then was fetched back, decrypted with the script and opened (22 awards, 174 nominees, 9,328 votes, 501 users, 0 sessions)

### The new front page and 2025's results (2026-11-09, deployed)

StrawWaffle got approval for the lab's look ("the lab is the official version now"). In that look:
- **`/`: the front page** (`src/home/Home.tsx`, `home.html`, `react-home.tsx`). A countdown to the voting start set in Settings (`startTime`), titled with `awardYear`, then "Voting is open!" with a Vote button and a countdown to the close, then "Voting has closed". With no start set, "Voting dates are coming soon". It switches by itself at the start, with a cheer. "Meanwhile, check out last year's results" goes to `/2025`. It has the lab's extras: music (starts only from its button, not on any first click as in the lab), drawn look, theme, and the drifting emotes. The lab's header controls are now `src/lab/HeaderTools.tsx`, shared.
- **`/2025`: last year's results**, the lab's results summary (`Summary`) fed from `src/archive/2025.json`. `Summary` takes a `load` now, and works without counts: percentages, margins in points, "Nominees" in place of ballots, a link to each award's reveal on stream, a note where a category doesn't add to 100%, and emotes as pictures for New Emote.
  - **The data**: the wiki's percentages for all 22 awards, parsed from the page source (all 22 verbatim now; the 7 "from the summary" categories matched exactly). Joined to `src/data.ts` for pictures and links (91 of 173 nominees have a picture). gpt71 and "MISSING SEGMENT" aren't in the site's data; Ukrainian Ana and Andrew Wilson matched under their spellings there.
  - **The wiki itself is off for two awards**, shown as printed with a note: Omegalul 125.02% and DGG Chatter 101.57%. To use real data later, replace the file (the same shape with counts filled in; `count` per award is there for that).
- **`/vote`: the old voting and results page**, until the lab's voting page replaces it (next). The admin's preview links, "Leave preview" and its sign-in now go there.
- Tests: the API test checks `/`, `/2025` and `/vote` (46 pass). The screenshot tests open `/vote`. In the browser: the countdown in light and dark, the switch at zero, the 2025 page, back and forward.
- The `dgga-mock` container had been mounting `server.mjs` from the deleted `stack-upgrade` worktree, so it couldn't start. It's recreated from the main checkout.

**Next (StrawWaffle's order): the lab's voting page as the real one.** `VoteDemo` saves nothing and shows 3 awards. It needs real ballots (`/api/vote`), sign-in, the voter's existing picks, every award, ranked awards, and the voting window. Then `VOTE_PATH` in `Home.tsx` points at it and the old page can go.

### No IP addresses, and plain backups (2026-11-09, deployed)

StrawWaffle: "remove the ip tracking, and we don't need the encryption thing anymore".
- **IPs:** sign-ins no longer store the visitor's address (it came from Cloudflare's `CF-Connecting-IP`). Migration `0008_no_ip` drops `sessions.ip` and strips `ip` from every vote's `sessionSnapshot`. Tested on a copy of live's pre-2026 backup: 9,328 votes, all stripped, all kept. The admin Votes tab lost its IP column, IP filter and "addresses shared by several voters" table. That table was the only bot signal; there's none now. `/api/me` and the votes list no longer return `ip`. The user agent is still kept with each session and vote.
- **Backups:** off-site backups are plain `.db` files now (they show who voted for what, so share the Drive folder only with organisers). They need only the rclone token. The older encrypted `.db.enc` files still restore with `BACKUP_PASSWORD` (kept in `.env` for that) and are deleted by the keeping rule within 60 days.
- **Still holding IPs, until they age out:** the local backups in `/data/backups/` from before this (they keep the newest 20) and the encrypted Drive backups (60 days). They hold the test voters' fake "seed" addresses and the admins' sign-in addresses.

### IP and browser recording as switches (2026-11-09, deployed)

StrawWaffle wasn't happy with removing them outright: the collaborator who'll host it later might want them. So both are now switches in **Settings → Privacy**, off for now:
- `recordIp` keeps the visitor's address (Cloudflare's `CF-Connecting-IP`) with each new sign-in, and through it with each vote.
- `recordAgent` keeps the user agent.
- When off, `sessions.ip` is null and `agent` is "". Switching off doesn't delete what was kept while it was on. Changes go in the history as settings.
- Migration `0009_optional_ip` adds `sessions.ip` back, nullable. It was tested on a copy of the live database (0008 had already dropped it there).
- The Votes tab shows the IP column, filter and shared-address table when `recordIp` is on, or when there are addresses to show. The shared-address table now ignores votes without one.
- **The original 2025 code did record both** (`src/routes/oauth.ts` in the recovered source): the IP and user agent at sign-in, copied into every vote. The real 2025 database would have held voters' IPs. Ours only ever held fake test addresses and the admins' own.
- API test: off by default, on keeps both, off again. 47 pass.

### The original 2025 zip, checked and archived (2026-11-09)

StrawWaffle downloaded the original `dgga25.zip` again (7.9 MB, 167 files, code only: no database, exports or secrets; `node_modules` empty).
- **Compared with the import commit `6b884f8`:** 166 files are byte-for-byte identical. The only file not imported is `scripts/data-to-json.out.json`, the output of `scripts/data-to-json.ts` (the nominees as JSON). It's an **older** export than the zip's `src/data.ts`, despite its later file date (2 January against 31 December): `data.ts` has the typo fixes ("podcast", "continuously", "malicious"…) and JohnHentai's link that the JSON lacks. So nothing is missing.
- **Archived** on Google Drive as `DGG Awards backups/archive/dgga25-original-source.zip`, uploaded with rclone and checked by MD5 against the original. Not encrypted (code only).

### Hover pass and the results side list (2026-11-09, deployed)

StrawWaffle noticed missing hover effects and a side list that didn't follow the page.
- **Hover:**
  - `.cozy-btn.primary` had none: the plain hover rule lost to its colour rule. The plain button hover is stronger now.
  - New classes in `lab.css`, colour or background only, 150 ms: `.cozy-row` (list rows, the scene steps, small icon buttons), `.cozy-card` (nominee cards), linked `.cozy-chip`s, `.cozy-logo`, and text links (`a.underline`). Tabs got one too.
  - Checked in the browser: all 10 sampled elements change on hover.
- **Results / 2025 side list:** the highlighted award is now worked out on scroll: the last one whose heading has passed the upper third, the last one at the very bottom (the short final awards never reached the old observer's band), and none above the first. The list scrolls itself to keep it in view: a third of the way down when it nears an edge, back to the top at the overview.

### One site: the real voting and results pages (2026-11-09, deployed)

StrawWaffle: `/vote?preview=voting` and `?preview=results` should show the new look, and "lab and non-lab should not be two different web pages; the lab is a slightly more experimental place, without touching what's agreed upon".
- **One page, `site.html` → `src/site/Site.tsx`**, at `/`, `/vote`, `/results`, `/2025` and `/lab`, with one header.
  - Tabs: Home, Vote (in voting mode, and for admins), Results (in reviewing mode, and for admins), 2025 results, and Lab (admins).
  - Pages slide like the lab's tabs did, and the music keeps playing.
  - `/vote?preview=results` opens the results, matching the admin page's link.
- **Removed:** the old 2025-style page (`App.tsx`, `index.html`, `src/components/`), `lab.html` and the lab's own shell, and the lab's voting demo and results tab, which the real pages replace.
- **`/vote` (`VotePage.tsx`)**, the lab's voting flow made real:
  - One award at a time, with the ballot on the side (it keeps the current award in view).
  - Pick one, or for ranked awards click in order (numbers on the cards; click again to take one out; Clear).
  - "Cast my vote" posts to `/api/vote`. **A pick or a ranking can be changed while its award is open** (2026-12-26, asked by a voter, rinlux agreed): the cards of a saved vote stay clickable, and a bar at the bottom of the screen saves the change or undoes it (a "Change my vote" button that unlocked them wasn't seen). The new ballot replaces the old in one transaction; the old vote stands until then. A top 10 (points) is still final once cast.  It starts at the first award not voted on, and has a finish screen.
  - Signed out: a banner and "Sign in to vote", returning to `/vote`.
  - Outside voting: "Voting opens …", "Voting has closed" or "the results are out". The check matches the server's: voting mode, between both dates.
  - **Admins always get a preview** when voting isn't open, or with `?preview=voting`. It loads nominees from `/api/admin/nominees`, so it works while locked, and nothing is saved.
- **`/results` (`ResultsPage.tsx`)**, this year's results with the results summary: public in reviewing mode, an admin preview otherwise.
  - **"Simulated votes"** (admins, in preview) uses `loadSimulated()` in `Summary.tsx`: a few hundred made-up voters per award, the same each time, built in the browser and never saved. It starts on when there are no votes yet.
  - **The tally** rinlux approved: `GET /api/vote/tally` (voters, ballots and per day), public with the results and for admins with `?preview=1`. It shows in the overview.
- **`/lab` (`LabPage.tsx`):** the Big screen and the Sound check, in the site's header (a second row with the lab's tabs, and the chat toggle).
- Tests:
  - API: the five addresses and the tally's access (48 pass).
  - Browser: the admin preview while locked (22 awards, a vote not saved), the results preview (real with tally, then simulated), the lab, locked and signed-out visitors, a real vote kept after reload, and a ranked ballot saved in order.
  - The screenshot script now captures the front page, voting and results of the new site; its old baselines are out of date.

### Previews only on request, and a user menu (2026-11-09, deployed)

StrawWaffle, after the one-site deploy:
- **The admin preview showed whenever voting wasn't open.** It should only show with the preview address: `/vote?preview=voting`, and `/vote?preview=results` or `/results?preview=1`. Without it, admins see what visitors see. No "preview it" link on the visitor notice (StrawWaffle: not wanted).
- **A user menu in the header**, as the old page had. It shows your destiny.gg picture (if you have one) and your name. Hovering or clicking opens a menu with your subscriber tier, team, member-since date, Admin (if you are one), a link to your destiny.gg profile, the admin page (admins) and Sign out. Signed out, it shows a Sign in button.
  - `GET /api/me/profile` returns your own destiny.gg profile (`fetchDggProfile`), kept 10 minutes per name. The menu is `src/site/UserMenu.tsx`.
- The Vote and Results tabs now follow what visitors see (voting / reviewing mode), plus the page being previewed. Lab stays admins-only.
- Tested in the browser:
  - `/vote` and `/results` without the address show the visitor notices; with it, the previews.
  - Tester's menu (no destiny.gg profile: a letter, plus Admin and the admin page).
  - Destiny's menu (picture, member since, team, profile link).
  - Hover open and close, signing out, and the Sign in button returning to the page. 49 API tests pass.

### Previews by stage, simulated votes on the big screen, and the music start (2026-11-09, deployed)

StrawWaffle: the Lab tab shouldn't be in an admin's header outside a preview, and the previews should all live under `/preview/<stage>/<page>`, with a stage per part of the year, and the front page previewable too.
- **Addresses:** `/preview/<stage>` is the front page, then `/vote`, `/results` and `/2025` under it. The stages are `before` (Before voting), `voting` (Voting open), `closed` (Voting closed) and `results` (Results out).
  - **The lab is `/preview/lab`**, with no stage (StrawWaffle). There, no stage is marked, the stage buttons go to that stage's front page, and the tabs lead to the stage the site is in now. `/lab` and `/preview/<stage>/lab` lead there.
  - `/preview` alone goes to the stage the site is in now.
  - The old `/vote?preview=voting`, `/vote?preview=results` and `/results?preview=1` lead to their new addresses. The address bar is updated to the full one.
- **In a preview** the header has a second row: a Preview chip, the four stages (switching keeps the page) and "Leave preview" (back to the same page as visitors have it; from the lab, to the front page).
  - The pages get the settings as visitors would have them at that stage (`stageConfig()` in `Site.tsx`). The real dates are kept where they fit, otherwise made-up ones that do: before voting, a start a week out; voting open, a close 11 days out; closed, an hour ago; results out, reviewing mode.
  - The tabs are the visitors' at that stage, plus Lab.
  - **Voting open → Vote** is the voting preview (nothing saved). **Results out → Results** is the results preview with the simulated-votes switch. At other stages these pages show the notices visitors would see.
  - Non-admins on a preview address get "Previews are for admins" and a sign-in.
- **Outside a preview, admins see the site as visitors do:** no Lab tab and no preview rows.
- **Jumping between previews** (StrawWaffle): in a preview, hovering the "DGG Awards" logo (or tapping it on touch) opens a menu of every preview page: the four stages, each with Front page, Vote, Results and 2025 results, then Lab, Admin page and Leave preview. The page you're on is marked. Clicking the logo still goes to the stage's front page.
- **The admin sidebar** has one "Preview" item instead of separate links. Hovering or clicking it opens the same list, beside the sidebar (under the top bar on phones), opening in a new tab. "Open the site" stays.
- The list lives in `src/lib/previews.ts` (stages, pages, `previewPath()`), and the hover menus share `src/lib/useHoverMenu.ts` (the user menu uses it too).
- **Simulated votes on the big screen:** the settings (gear) have "Votes: Real / Simulated". It starts on simulated when there are no real votes, using the same made-up numbers as the results preview (`loadSimulated()`), and a "Simulated votes" chip shows in the controls. The big screen's nominees now come from `/api/admin/nominees`, so pictures and clips show while the site is locked.
- **The music started slowly.** The track opens with 2 s of silence and a 4 s fade-in (measured: silent to 2 s, −62 dB rising to −17 dB at 6 s). Loading wasn't the cause: the file is 2.5 MB with its index up front. Now:
  - The first start jumps to 6.02 s (a bar line on the beat map's grid), where the music is in fully, with a 0.4 s fade-in of our own.
  - Looping is by hand: at the end it goes back to 2 s, skipping the silence, and keeps the song's own fade-out and fade-in as the way round. The loop doesn't count as a pause, so the music button stays as it is (not tested in a browser: a full loop takes two minutes).
- **The drawn look is always on** (StrawWaffle): the pencil button is gone from the header, and so are the plain-look versions (`useDrawnLook`, `setDrawnLook` and the `lab.drawn` setting). Frames, hatched bars, the circled winner and the box round a pick always show.
- **Deployed** 2026-11-09 after a backup (`/data/backups/2026-11-09T22-19-17-280Z-before-deploy.db`). Live checks: every page and preview address 200, `/api/admin/checks`, `/api/me/profile` and `/api/lab/emotes` 401 signed out, `/signin` to destiny.gg.
- **Housekeeping:** the 23 merged worktrees were removed. The screenshot script now also captures the four stage previews. Its pictures aren't in git: two runs of this build match pixel for pixel, except the admin Votes tab (vote times).
- Tested:
  - typecheck and 92 unit tests; 49 API tests, with the preview addresses added
  - in the browser: both preview menus (hover, jump, close, current page marked, the admin one on a phone), every stage and page, a preview vote not saved, the old addresses rewritten, `/lab#sound` kept, non-admin and signed-out refusals, the big screen switched to simulated votes with the reveal running, and the music's first play starting at 6.02 s

### The big screen reads omnichat: destiny.gg, Kick and YouTube (2026-11-11)

StrawWaffle asked whether the stage could use omnichat (https://omnichat.destiny.gg), which pools destiny.gg, Kick and YouTube chat; gum.vyneer.me runs the same software for another channel. His picks: draw other platforms' emotes as pictures, fall back to destiny.gg chat if omnichat goes down, and mark non-destiny.gg names with a small platform icon.
- **Omnichat's socket:** `wss://<host>/ws?chat=<slug>` (`/api/chats` lists the slugs; Destiny's is `destinygg`). JSON frames; chat is `type: "message"` with `platform` (dgg, kick, youtube, twitch), `user.username`, `user.badges` (destiny.gg messages carry destiny.gg's flair ids, e.g. `flair13`), `user.subscription.tier`, and `content.originalText` with `blocks` marking emotes (`id`, `originalId` as typed, `platform`, `url`). Like destiny.gg it answers 403 to another site's Origin and works with none, so the server reads it. Its page pings (`{"platform":"system","type":"ping"}`) every 10 s; the relay does too.
- **Summarizer** (`chat-aggregator.ts`): `ingestOmni` beside `ingest`, both into one `add`. Emotes come from the blocks (no catalogue needed); other platforms' emotes are named `<platform>:<name>` and their pictures sent in `summary.pictures` (plain https only). Events, speakers and said lines carry `platform` when not destiny.gg. Flairs count only for destiny.gg messages (Kick has its own "moderator" and "subscriber" badges), so Kick mods aren't "verified". The same name on two platforms is two people. Kick and YouTube bots are skipped by name (`BOT_NAMES`).
- **Relay** (`chat-relay.ts`): one per source (`CHAT_SOURCES`: omnichat, gum as a test, dgg), chosen by `/api/lab/chat?source=`. After 3 failed reconnects, an omnichat relay passes on destiny.gg chat's summaries (`status.fallback`) and keeps retrying; it switches back when omnichat answers (tested: down to fallback in 7 s, back 18 s after it returned).
- **Stage:** Advanced → "Chat from": omnichat (the default, StrawWaffle's call), destiny.gg chat only, the gum test, or the simulator. The simulator now sends omnichat frames through `ingestOmni`, so it shows everything the stream will: about 70% destiny.gg, 22% Kick and 8% YouTube chatters with their marks, Kick's global emotes as pictures (POLICE, collectiblesFlushed, collectiblesarnoldHalt, collectibles4Weird), combos in either, name colours, plain words and the odd verified line. At 300 messages a second the aggregator takes about 0.3 ms per quarter second. `paintEmote` / `<Emote>` draw `<platform>:` emotes from their picture (`.emote-picture`); `.platform-mark` puts K, YT or TW before the name on characters and chat lines.
- Tested live on gum (Anything Else on Kick plus destiny.gg chat): Kick chatters and their emotes on stage, no page errors. 3 new unit tests from recorded frames.

### The chat window shows people's messages, with filters; the winner's words (2026-11-13)

Until now the chat window showed only emote-only messages, combos and verified people's words, from StrawWaffle's answer on 2026-11-09 ("messages that are not pure emotes can be removed most of the time"). He meant the speech bubbles over the characters; the window should show chat, with options for what it lets through. And a winner with a destiny.gg username set should get their words beside the win screen. His picks: Kick and YouTube words shown too, links hidden completely, the winner's last messages in chat (and try a typed line too).
- **Relay summary** (`chat-aggregator.ts`): `lines`, a random sample of up to 6 messages with words a quarter second (not emote-only, not verified), with `emotes` (word → emote) and omnichat's `id`; `removed`, who moderators took down. destiny.gg's `MUTE`/`BAN` (`data` is who) and `DEATH` (`nick` is who), as chat-gui handles them; omnichat's `moderation-action`: `delete-message` (`action.uuid`, the message's `uuid`), `mute` and `ban` (`action.target.username`). Omnichat passes destiny.gg's mutes on itself (seen live), so nothing else listens to destiny.gg chat for them.
- **Last messages:** the aggregator keeps everyone's last 5 (5,000 people, least recently heard from forgotten first), and drops them when a moderator takes the person or message down. The page asks over the same socket: `{"recent": ["name"]}` → `{"recent": {name: [...]}}` (`ChatRelay.recentFor`, any platform under that name, 3 latest).
- **Filters** (`src/lab/chatFilter.ts`, the gear's "Chat window", remembered per browser as `lab.stage.chat`): everyone's messages (on); muted or banned: take their messages out (default), show `<censored>`, or leave them, as destiny.gg chat's own setting; star out bad words, destiny.gg chat's list (chat-gui `BadWordsCensorshipFormatter.js`: matched inside words too, emotes left alone) plus words of our own; hide repeats (a message over 15 letters sent again by anyone within 30 s, a short one only by the same person, so "W" from many still shows); hide messages over 200 characters; hide links. At most 2 messages a quarter second reach the window.
- **Winner's words:** nominees have two admin-only fields (migration 0013, `options.chatName` and `winnerLine`, in the nominee form under the description; like `listNumber`, kept out of everything public, in the export and history). "Beside the winner" (gear): their last messages in chat (asked every 4 s on the winner scene, through the same filters; long ones cut, not dropped), the typed line, or nothing. Shown in a bubble to the right of the winner card with the nominee's emote (or the last one they used); it sits outside the scene's box, which scrolls and would clip it. Ties show the first winner only.
- **Simulator:** some words with a swear, links and a long one; endings so not all are repeats; a moderator mutes someone just shown every 10 s; nominees with a chat name chat now and then, so the winner has words.
- **Also fixed:** the nominee export left out the list number (it asked for the public fields).
- **Follow-ups the same day (StrawWaffle):**
  - **Emotes drawn together.** destiny.gg's emotes.css has rules for some emotes beside others (`.emote.GIGACHAD + .emote.BLADE`, `:first-of-type`, `:has(+ .emote)`): 32 of them, worked out from the stylesheet by `combiningEmotes` (`src/server/lab/emotes.ts`, `/api/lab/emote-combos`, refreshed every 12 hours). Those rules only match emotes that are siblings, so a message's emotes are now drawn as children of one "text" span (`ChatText`, `EmoteRow`, `paintEmotes`). The relay sends every emote of an emote-only message of two or more as `seq`; the chat window shows them all, and a character shows the whole group if it holds a combining emote (else its last emote, as before). The simulator sends some (GIGACHAD BLADE, Clap ApeHands, BoomerSippy BoomerSippy…).
  - **Speech bubbles were missing:** "Hide repeats" held back verified people's lines (the simulator has 4 of them). Their words are filtered but never counted as repeats now.
  - **Speech bubbles for anyone** (gear: "Speech bubbles": anyone, about one a second, the default; verified people only; none). Verified people were 5 of 533 messages in 2 minutes of live chat, so bubbles were rare. Anyone's bubble goes over someone already on stage without one, from the sampled lines, through the chat window's filters; verified people's as before (they get a character if needed). "Verified messages in the chat window" is now only about the column. The bubble floats above the character (absolute), so showing it no longer moves the emote, and has only the words (`withoutEmotes`): the emote shows on the character. Near the screen's edge a bubble can be cut off.
  - **Flyers:** a share of newcomers (gear: "Flying", default 20%) fly in the sky strips beside the scene (or its title, a clip, or the winner's bubble), from near the top down to 40 px below the horizon, under StrawWaffle's propeller hat (`src/media/propeller-hat.gif`), bobbing and lifting on the one of each bar. A side without room (under 70 px) sends them to the other; with neither, they walk. Cucked already wears one, so gets none (`HATTED`).
  - **Destiny's Kick emotes** (`destinySideEye`…) are drawn as destiny.gg's own (`SideEye`) when one exists, matched without case: 60 of his 105. Some of Kick's copies have a black background baked in (destinySideEye, destinynathanW, destinyGLIZZY); three without a destiny.gg match still do (bidenW, Rustle, Sponge). The omnichat relay loads the emote catalogue for this.
- **Event log:** a container, `dgga-eventlog`, keeps the first example of every event type from omnichat and destiny.gg chat, with counts (`scratchpad/eventlog/events.json`, `logger.ts`). Seen so far: Kick `subscription` events and `url` blocks, destiny.gg `VOTECAST`/`POLLSTART`. StrawWaffle asked for it; remove it with `docker rm -f dgga-eventlog` when done.
- Tested: 127 unit tests (new: lines, removals, recorded mute/ban shapes, last messages, the filters, repeats), 52 API tests (the admin-only test covers the new fields and the export), the simulator in a browser (links stripped, swears starred, a mute shown as `<censored>`, the winner bubble from chat and from the typed line), live omnichat (40 of 60 lines were words from all three platforms with emotes inline, none with links or over 200 characters), and the admin form saving both fields.

### Admin pass: finding problems, dates per award, who's leading (2026-11-11)

StrawWaffle asked for all five of these after a look over the admin page.
- **Search and a problems filter** above the category list (`NomineeEditor.tsx`). The search covers names, descriptions, ids and list numbers ("#41") in every award. The filter shows all nominees, those with errors, or those with any problem. Both lists shrink to what matches, a lone match opens, and a line says how many are shown (or, unfiltered, the errors and warnings in all). Dragging still works while filtered: the shown rows swap places among themselves (`mergeOrder`).
- **"Ask for a date"** per award (migration 0012, `categories.askDates`, default on). Off, its nominees aren't warned about a missing date, but a date that's filled in is still checked against the award year. Admin-only: public nominee data leaves it out. Recorded and undoable like the other category settings. StrawWaffle or rinlux untick it on the awards about people; it isn't set for them.
- **History** says what an import did ("Moved 67 nominees", "Set 14 pictures and changed 119 emotes") instead of "Imported 0 nominees".
- **Votes tab:** a "Leading" column, counted as the results will be (`/api/vote/results?preview=1`, every minute): the most points, the runoff winner ("after 3 rounds"), or the most votes with the share. Ties name everyone tied.
- The voting style option reads "Top 10 by points", with the rule in the hint under it.
- Also: the lab's practice top ten takes the award voted by points, whatever its id (data, not a fixed id), and the admin profile route uses the 6-hour cache, since the top ten now loads every profile at once.

### The big screen for the stream, the wildcards in the vote, the year in chat (2026-11-10, deployed)

Built on four branches at once (stage-camera, stage-polish, wildcard-vote, chat-story, then fullscreen and wildcard-numbers), merged in `combined`, deployed after a backup (`/data/backups/2026-11-10T22-34-57-371Z-before-deploy.db`). Migration 0011 adds `options.listNumber`.

**Room for the streamer's camera** (StrawWaffle: a good default, plus draggable boxes so he can fix it himself). The default copies Destiny's usual stream (screenshot StrawWaffle sent): the website chat down the left third, the camera slot under it (bottom 27%), the show on the right two thirds (15% to 84% of the height), leaving the bottom-right corner (his TTS icon) and bottom middle (Discord speakers) to the characters. With chat off, the show centres above the slot.
- **Camera slot:** a hand-drawn `Sketch` frame with "Place camera here"; Settings can hide it. Nothing in the show goes over it; characters may walk behind it.
- **Arrange layout** (Settings): drag a box, or its bottom-right corner to resize, snapping to half percents. Boxes: chat, camera, and the show (scenes, results and clips are one box; clips lower over the scene). Only moved boxes are kept per browser (`lab.stage.layout`, `src/lab/StageLayout.tsx`); "Reset layout" clears it.
- **Controls** (`src/lab/StageControls.tsx`, `ShowControls`): award, the four scenes, Back/Next, Reveal next, All but the top 3, Reveal all, the runoff rounds, clips, and a row of icons (music and volume, website chat, Settings, full screen). They sit **in the camera slot**, so on stream his camera covers them while he clicks them in his own browser. **Pop out controls** opens `/preview/lab?remote=stage`, synced over a BroadcastChannel (`dgga-stage`; same browser, no server): the big screen owns the show and sends its state, the pop-out sends commands and pings every 2 s; while it's open the slot shows only the frame. Music plays only in the big screen's window.
- **Full screen** (icon in the controls, or Settings): hides the site header and lab tabs (`stageFull` in `Site.tsx`) and asks for the browser's full screen (needs a click in that window, so from the pop-out it only hides the header). Esc leaves. In full screen the gear opens Settings as a panel beside the slot (`FloatingSettings`). Not remembered.
- **Settings** is a tab at the right of the lab's tab row (`#lab-tools`, a portal): votes, website chat, camera frame, full screen, arrange, reset, pop-out; "Advanced" holds the cast settings and stats. The old gear panel is gone.
- **The crowd spreads by free space:** while a panel (scene or clip) is down, of those whose lane is in the rows it covers only the share the side strips' width is of the floor stays; the rest step down into the open rows (`home`, `roll` on each character, in the frame loop), and go back when it lifts.

**Scenes and reveal polish** (`Scenes.tsx`, `Results.tsx`, `StageRunoff.tsx`):
- Nominees without a clip are plain cards (no play button; arrow keys skip them); an award with no clips is an introduction. Descriptions show under names. 9–24 nominees: small cards; more than 24: a list.
- **The runoff on the big screen:** for ranked awards decided over more than one round, the first-choice board marks no winner; then "Run the runoff →" steps round by round against a "half" line, and the winner card says which round won it. Simulated votes include made-up ranked ballots counted by `instantRunoff`.
- **Labels:** "146 votes / 25.6% of first choices"; points read "110 points". The number and its unit sit apart (number left, unit right) so the units line up while numbers count.
- **All but the top 3** button. Boards longer than 12 (and every points award) reveal the top 10 plus a line for the rest ("57 more with fewer points").
- Emote nominees show the moving emote and their description.

**The wildcards in the official vote** (StrawWaffle: everyone gives a top ten, points are added up, one ranking and one winner; the wildcards get their own award; Groups A–E stay in DGGer, their voting still open).
- **Voting style `points`** (`src/lib/voting.ts`): a ballot is up to 10 nominees in groups of equals (`places`), stored with equals sharing a rank. 10 points for first down to 1 for tenth, shared by equals (same function as the lab's). Most points wins; ties go to more first places, then more ballots placing them.
- **Server:** `POST /api/vote` takes `places`; `GET /api/vote/places`; `GET /api/nominees/:category/:id/profile` serves destiny.gg cards for points-award nominees (cached 6 h; watch for rate limits). Ballot counts are per voter and award. Results add `points` and `placed`; `percentage` is the share of points.
- **Vote page:** `TopTen` (from `RankChatters.tsx`) is shared with the lab: swipe, compare, then Cast. Progress kept in the browser (`vote.top10.<award>`) until cast. Key hints hidden on touch.
- **Data, run live 2026-11-10** (`scripts/split-wildcards.ts [--dry-run]`, backup `…22-35-23-786Z-before-split-wildcards.db`): created "DGGer wildcards" (`dgger_wildcards`, points) after DGGer and moved the 67 wildcards (DGGer now 56). Titles lost rinlux's number ("52. aus_bits" → "aus_bits", 52 kept in **`listNumber`**, admins only: shown as "#52 on the list" in the editor, never sent to voters, API-tested), and descriptions lost DGGer's group note ("Wildcards, 67 to choose from, top 5 advance:"). One history entry: undo moves them back with their old titles and descriptions. History imports can record `moved` nominees (`moveNominee` refuses nominees with votes).
- **Open:** the award's name (DGGer's is "DGG Chatter of the Year"); the DGGer groups could move their numbers to `listNumber` the same way.

**The year in chat:** StrawWaffle picked the story. `/chat` is the story (`src/site/ChatStory.tsx`); "See all the numbers" leads to the full page at `/chat/all` (`ChatReviewPage.tsx`), which links back. Both read through `useReview` (reviewing mode, or admins with `?preview=1`). In the preview menus as "Year in chat: every number" (`/preview/<stage>/chat-all`). The calm draft and the lab's two chat tabs are gone.

**Remove clip** in the editor's Clip section (`DELETE /api/admin/clip`): clears the clip fields, recorded and undoable, refused while building or with no clip; the file and picture stay.

**Tests:** 116 unit (new points tests) and 52 API tests (points voting, list number admin-only, remove clip, `/chat/all`). The `/Media/key-…` template that failed `data.test.ts` now spells the five key files out.

**Test containers:** `dgga-lab` (3600) runs this code with a live copy, the wildcards split, and `ADMIN_USERNAMES=Tester,StrawWaffle` so StrawWaffle can sign in under his own name. `dgga-new` and `dgga-review` were rebuilt for the branches (dgga-new has dummy `R2_*` settings so live pictures load; that breaks API clip tests, so run those on a container without them).

### The wildcard cards, second pass: space, colour, emotes, big keys (2026-11-10, deployed)

StrawWaffle, from a screenshot of the dark theme: use the space better; keys twice as big, bigger buttons, and the button should show pressed while its key is held; the card was too plain, it needs colour; and emote flair like the rest of the site.

- **The swipe card is two panels** (`HeroCard`, up to `max-w-6xl`): a hero tinted by their team (PEPE green, YEE amber, else the primary) with their emote big and gently bobbing (`rank-bob`; shrunk to fit if wide, `FitFace`), their name (smaller type for 11+ and 14+ letters, so it stays on one line), "Emote: X" and the profile link with their photo; then coloured tiles: **Subscription** in destiny.gg's own tier flair colours (the site's `--nick-flair*`: tier 1 flair13, 2 flair1, 3 flair3, 4 flair8, 5 flair42), **Team** with the team's emote, **Member since** as "8 years" big in the hand font with the date under it, **Bio**, and **Signature** filling the rest. All 67 come out one height (460 px at 1440 wide), no overflow (checked on a contact sheet again).
- **Flair:** PepoThink by "Top 10 material?" (Hmm on the second pass) and the match heading; Klappa, NoThanks and Hmm on the Yes!/Nope/Maybe stamps; SHRUGSTINY on "No bio", Hmm on "No signature" and a missing profile. The comparison cards got the same colours (tier, team with its emote, an emote box tinted by team).
- **The comparison screen to match** (StrawWaffle: "this screen also looks odd"): each side is a `MatchCard`, the swipe card smaller: a band tinted by team (emote, name, profile link, emote name), then the same coloured tiles, three across once the card is 24rem wide (a container query, so groups of equals in columns still fit), Bio and Signature. The pair widens to 36rem per column. The record chip has GIGACHAD for "Unbeaten" and PepeHands for "Lost to…". The old labelled-list `ProfileCard` is gone.
- **Keys and buttons:** keys 56 px (`h-14`; Back's 36), answer buttons larger (`rank-btn`), and `is-pressed` while the key is held (`useHeldKey`).
- **A bug this caught:** with the held key re-rendering mid-press, keydown listeners re-added on every render missed the press (a listener swapped out during an event isn't called), so arrow keys stopped answering. Every keydown handler is now registered once and reads the latest render through a ref (`useKeydown`), and each card or match takes one answer even from two quick presses (`answered`).

### The wildcard cards, polished, with motion and sound (2026-11-10, deployed)

StrawWaffle liked swipe then compare, and asked for polish: the swipe card has one person, so more room; cleaner, labelled cards; checked against every chatter; cute animation and sound effects.

- **Survey of all 67 profiles first** (live destiny.gg): 32 of 65 bios are destiny.gg's placeholder "It's a secret..."; 41 profile photos are the default "buddy" drawing; 37 signatures, mostly 5.9 : 1 wide, some down to 2.3 : 1; 2 have no profile (wwholen, SydneySweeny: misspelt?), 3 no emote, 17 not subscribed, 12 no team; bios up to 160 characters; names up to 17 (Bluelivingabandon).
- **The card** (`ProfileCard`, `large` for the swipe): the emote is the big picture (it widens for wide emotes) with "Emote: X" under the name; the profile photo is the small avatar by the link; then a labelled list: Subscription, Team, Member since (with how many years), Bio, Signature (in a dashed box, a fixed height, centred). Missing values say so in grey ("Not subscribed", "No team", "No bio", "No signature"); "It's a secret..." counts as no bio. No emote: their initial. On a phone the picture sits above the name. The swipe card has a steady height (32rem from `sm`), so the buttons don't move.
- **Checked on every card:** all 67 captured and measured (`rk8.mjs` in the session scratchpad: a contact sheet): no overflow, every card with a profile has its five rows, one height.
- **Motion:** a new card or match rises in (`rank-card-in`, off for reduced motion); dragging tilts the card and fades in a "Yes!" or "Nope" stamp; an answer flies it off that way ("Maybe" drops it); a Yes throws seven of their emote (the lab's bursts); in a match the picked side pops and the other fades for 0.2 s.
- **Keyboard keys on the buttons** (StrawWaffle: the controls should be obvious): ← on No and Left is better, ↓ on Maybe and Equal (with =), → on Yes and Right is better, Backspace on Back (newly bound to Back too). The key pictures are from StrawWaffle's pack, **Mr. Breakfast's Free Prompts (CC0)**: the light keys, as `src/media/key-{left,right,down,equals,backspace}.svg` (plain SVGs, no scripts), served at `/Media/`. They read in both themes, and are hidden on touch screens (`hover: none`). The written key hints are gone.
- **Sound** (`src/lab/sfx.ts`, Web Audio, no files): yes two rising notes, no a soft drop, maybe a tick, a pick a pop, equal two equal notes, Back a fall, the finished top ten a little arpeggio. At the music's volume, muted with it.

### Ranking, fifth take: swipe first, compare only the finalists (2026-11-10, deployed)

StrawWaffle, after the knockout: still too many choices; the aim is least effort (decision fatigue), not fewest comparisons; he suggested a quick yes/no pass first. Research backs it: per item, paired comparisons take about four times as long as a rating (Touchstone's comparison of 8 scaling techniques); ratings are best for broad coverage and comparisons for the top tier, and mixing the two beats either alone ("The Benefits of Diversity", 2026); Q-sorts start by splitting the cards into three rough piles before any fine ordering.

- **`src/lab/triage.ts`** wraps the knockout: (1) swipe through everyone once, yes (top ten material), no or maybe; (2) the finalists are the yeses; over twice the top (20) and there's one more yes/no pass over the yeses only ("still a yes?"; keeping fewer than ten there keeps the whole pile); fewer than ten yeses and the maybes join; nobody else is looked at again; (3) the knockout (`rank.ts`) orders the finalists, ties and the crossing pick as before. With 15 finalists: 67 swipes and about 40 comparisons, against 123 comparisons before.
- **The page:** one card at a time, the whole profile, ← no, ↓ maybe, → yes, or drag the card left or right; the next card's profile loads in the background; the counter says how many yes and maybe so far. Then "12 finalists · comparison 3 · about 31 to go". The final list says "67 swipes, 26 comparisons". Saved key `lab.rank.wildcards.v5`; Back works across both stages.
- Tests: `tests/triage.test.ts` (finalists, the maybes joining, the second pass, fewer than ten in all).

### Ranking, fourth take: a knockout for the top 10 (2026-11-10, deployed)

StrawWaffle, after the insertion take: don't bother with splits until they're an issue; a newcomer is most likely not top 10, so comparing them with the top 9 teaches little; he proposed comparing every uncompared person with first place, and asked for research. A simulation (3,000 runs, ordered top 10 of 67; the script is in the session scratchpad, `topk-sim.ts`): knockout tournament 123 average, 126 worst; insertion with the cutoff first (then live) 143 / 183; replacement selection with a heap 182 / 238; comparing everyone with first place 345 / 531. The floor is about 60 bits. Comparing with first place is costly because losing to the first says almost nothing, while losing to the 10th settles it; and after the sweep only #1 is known. StrawWaffle agreed to the knockout and to dropping the whole-ranking view.

- **`src/lab/rank.ts` is a knockout** (Knuth 5.3.3): a bracket of 128 with byes; round 1 pairs everyone off (33 matches), winners meet winners; after n − 1 = 66 matches the winner is first place. Then their spots empty and only their matches replay (about log2 n = 6 or 7), finding second among those who lost to them, and so on: 111 to 129 choices for 67 and a top 10, no bad runs. Whoever loses to a loser is never asked about again.
- Equal sends both on as one unit; a unit that wins holds that many places. A group crossing the line at the end is one pick of exactly those who fit, as before. `lostTo` records who beat whom, so a card says "Lost to #1 Trio" in the later rounds, or "Unbeaten".
- **The page** (`RankChatters`, now top 10 only): "Round 3 of 7: who's better?", then "Finding 2nd place: who's better?"; standings so far with how many are still in the running and out. The whole-ranking lab view is gone; the view is "Wildcards: top 10" (`/preview/lab#rank-top`). New saved key `lab.rank.wildcards.v4`.
- Tests rewritten (`tests/rank.test.ts`: first place in exactly 66, 111–129 in all, ties, one pick, lostTo, estimates). A browser run on the live wildcards with 8% Equals: first place after 66, done in 106.

### Ranking, third take: insertion, and picking exactly who fits (2026-11-10, deployed)

StrawWaffle, after trying the top 10: splitting a group cost far too many choices (it ranked the group all over again), and the comparisons felt random; he asked for midpoints. So `src/lab/rank.ts` is now **insertion**, for both views (`/preview/lab#rank` and `#rank-top`):

- Chatters are placed one at a time into the list so far. The newcomer is on the left; on the right, whoever holds the midpoint of where they could still land (binary search), so every choice halves what's left to learn. Equal puts them in that group. The right side says where that group currently stands ("Currently 4th", "Currently equal, places 1 to 10").
- **Top 10:** once ten are placed, a newcomer's first question is against your current 10th ("Does X make your top 10?", chip "the cutoff"). Worse: out after one choice, never asked again. Better: midpoint questions among the top. For 67, about 146 choices on average (merge sort: 207); the whole ranking about 318 (was 325). "At most" is the worst case, where everyone beats the cutoff (310).
- **A group crossing the line is one pick:** "N are ranked equal for places a to b, but only k fit: pick the k who stay." Exactly k; they stay equal, sharing those places' points; the rest drop out. One step, whatever the group's size.
- **Standings so far** under the pair: the list with the cutoff group marked, and how many are placed, to go and out.
- New saved keys (`lab.rank.wildcards.v3`, `…v3.top10`): earlier runs don't replay. Tests rewritten in `tests/rank.test.ts` (order, ties, cutoff first, one pick of exactly k, points, estimates within 20 of 20 simulated runs).

### Wildcards: top 10, with points (2026-11-10, deployed)

A copy of the ranking for StrawWaffle's next idea: only each person's top 10 matters. Lab view "Wildcards: top 10" (`/preview/lab#rank-top`), next to the whole ranking, which is unchanged. Same page (`RankChatters top={10}`), saved under its own key (`lab.rank.wildcards.top10`).

- **Only the top 10:** a merge stops once it has 10 (`top` in `src/lab/rank.ts`), and the rest drop out, never asked about again. For 67: about 207 choices, at most 218 (a whole ranking: about 325).
- **Equals may share places in the top 10, and points:** 10 for 1st down to 1 for 10th; equals share the points of the places they take (tied for 8th to 10th: (3 + 2 + 1) / 3 = 2 each). `points()` in `rank.ts`; shown in the final list and in "Copy as text".
- **A group crossing the line is split:** if equals run past 10th (four tied for 8th to 11th), you rank just that group for the places left (three), with Equal still allowed; if it still crosses, it's split again. A note above the pair says which places. The "to go" estimate doesn't foresee a split: it rises when one starts.
- The final list also names everyone not in the top 10.
- **Holding an arrow key answers once** (key repeats are ignored), in both views. StrawWaffle found holding one kept voting.
- Tests: `tests/rank.test.ts` (the top 10 in order in far fewer questions; equals inside the top and their points; a crossing group split until it fits).

### Ranking the wildcards, second take: two at a time, the whole profile (2026-11-10, deployed)

StrawWaffle tried the first take: the more there is to go on, the easier the choice, and keys are the quick way. Ranking batches by clicking places felt slow, so:

- **No batches:** every step is two sides (or groups of equals), from the first choice: ← → or ↓ / =. `start(ids)` now begins from single chatters (`size` 1); batches still work with `size` 5. Saved under a new key (`lab.rank.wildcards.v2`), so a run from the first take isn't replayed.
- **Everything on the profile, every step:** their emote or picture, the profile photo, tier, team, member since, the whole bio, the signature, the link (still not nationality, gender or age, which the site never reads). Something extra (chat stats?) may come later.
- **Choices left:** "about N to go, at most M · every Equal means fewer". The estimate (`expectedLeft`) is merge sort's average with no ties: a + b − a/(b+1) − b/(a+1) per merge. For 67: about 325, at most 342; it's within 15 of the average of 20 simulated runs (unit test).
- **Groups use the width:** equals sit in columns (at least 15rem each), a side is as wide as its columns (up to three), and the pair is as wide as needed, up to the window.

### Ranking the DGGer wildcards by hand, with ties (2026-11-10, deployed)

StrawWaffle wants to try ranking the 67 wildcards (DGGer nominees whose description says "Wildcards") in the lab: `/preview/lab#rank`, "Rank the wildcards".

- **How:** the 67 are dealt at random into 14 batches of 4–5. Each batch is ranked by giving each chatter a place (the same number ties). Then the batches are merged two at a time, as merge sort does: two chatters (or two groups of equals) side by side, pick one or "Equal". Equals join into one group and move together from then on, so ties cost no extra questions (if A = B and B = C, then A = C). Keys: ← → for a side, ↓ or = for equal.
- Each side shows the chatter's destiny.gg profile card (tier, team, member since, bio, signature, a link), from the editor's `/api/admin/dgg-profile/:name`. The next pair's profiles load in the background.
- **At the end**, the full list: places shared by equals (1, 1, 3…), the top 5 marked, "Copy as text" (`1. Josh = Damon`).
- **Saved in this browser** as you go (`lab.rank.wildcards`: the order dealt and every answer, replayed), with Back and Start over. Nothing is a vote and nothing goes to the server.
- The logic is `src/lab/rank.ts` (plain data, unit-tested in `tests/rank.test.ts`); the page is `src/lab/RankChatters.tsx`. "At most N to go" counts the worst case; ties and runs where one side runs out early make it fewer. With random answers on the live wildcards it took 14 batches and 111 comparisons.

### Draft pictures: the wiki for people, an emote for chatters (2026-11-10, deployed and run)

StrawWaffle's idea: nominees without a picture get a draft one.

- **People** (Ally, Antagonist, Brainlet, Buddy, Employee, Frenemy): the main picture of their DGG wiki page (`wiki.destiny.gg`, MediaWiki's `pageimages`), uploaded as an ordinary picture. Pages are mapped by hand in `scripts/draft-pictures.ts` (`WIKI`): the wiki's search picks wrong pages (Connor gave Alex O'Connor, so he's left out). No page or no picture: Mehdi Hasan, Prof. Dave, Kafka, FreyaHolmer, Jaydr (redirects to "Chatters"), 10minuteads.
- **Chatters** (DGGer of the Year, and people above with no wiki picture who chat): an **emote**, drawn live where the picture goes. destiny.gg profile photos were tried first, but they are only 8 preset drawings and 76 of 117 chatters have the default one.
  - A new nominee column `emote` (migration 0010), set in the editor's Picture section and shown, moving, by destiny.gg's `emotes.css` on the vote cards, the big screen, the results and the admin list. A picture always wins. `admin.html` now links `emotes.css` too. The `missing-media` check counts an emote as media.
  - Which emote: the one that's "most theirs" (StrawWaffle's pick). From their top five emotes this year (from the chat logs, dgg-scs), the largest share of their emote uses, weighed by how few other nominees have it in their top five (tf-idf), so OMEGALUL (the top emote of 71 of 117) rarely wins. Only emotes destiny.gg still has.
- **Run:** `bun scripts/draft-pictures.ts <top-emotes.json> [--dry-run]` in the app container (copy the file in with `docker cp`). The JSON is `{ "<nick>": { messages, emotes, top: [[emote, count], …] } }`; it isn't in the repo. Nominees with a picture or emote are skipped. It backs up first and is one history entry; undo takes off its pictures and emotes (`after.pictures`, `after.emotes`), except any changed since.
- **Chatting, and emotes drawn only in chat:** destiny.gg's `emotes.css` animates some emotes only inside a chat message (`.text > .emote.Chatting`); anywhere else Chatting was its whole 10-frame strip, still. `Emote` (and the big screen's cast, through `emoteElement`) now puts each emote in a `<span class="text" style="display: contents">`, and repeating animations loop forever on the big screen too (`loopRepeating`), as in `Emote`. StrawWaffle spotted it on the big screen.
- **Run live** 2026-11-10 after a backup (`/data/backups/2026-11-10T01-31-18-360Z-before-draft-pictures.db`; the deploy's is `…01-30-47-793Z-before-deploy.db`): 14 wiki pictures and 119 emotes set, one history entry.
- **Emotes redone** 2026-11-10 (StrawWaffle's call) from a second chat-log count that merges spellings differing only by case and scores each emote against chat's overall rate (`nominee_emote_stats.csv`, not in the repo). Each DGGer nominee got the emote they use the most times above chat's rate, among emotes that are at least 1% of theirs. Ranking by keyness (log-likelihood) instead gave OMEGALUL to 10 heavy posters. 75 of 117 changed; 87 different emotes, up from 65 (BUTTSTINY 6, for the Vernandas). Applied by a one-off script in the app container after a backup (`/data/backups/2026-11-10T15-19-46-665Z-before-emote-overuse.db`), as one history entry: undo restores the old emotes. `draft-pictures.ts` still uses the old top-five method.
- **"Trademark emote"** (StrawWaffle's pick of name): the wildcard cards in the lab label the emote so, with a hover (`title`, also on focus) explaining how it's picked (`Trademark` in `src/lab/RankChatters.tsx`). Lab cards only, not the vote page. Deployed 2026-11-10 (backup `…15-24-37-786Z-before-deploy.db`).
- **The yes cheer** on the wildcard swipe now rises in a strip under the controls (in `RankChatters`, not the per-card `Swipe`, which is remounted each card and used to cut it off after 230 ms), over 2.6 s (`useBursts`' `fire` takes a duration). On a 900-px-tall screen the strip is below the fold. Deployed 2026-11-10 (backup `…15-32-49-957Z-before-deploy.db`).
- Dry run on a copy of the live data: 14 wiki pictures, 119 emotes, 15 left as they are (the six people above; and ningquang, Mexijo, SydneySweeny, wwholen, owoot and the nameless "12." in DGGer, which have no messages this year: probably misspelt).

### The big screen's cast, the way dgg-radio keeps it (2026-11-10, deployed)

StrawWaffle: with the live chat only a few people showed up, even in an active chat; look at how dgg-radio decides who stays, and expose the settings.
- **Why:** only emote-only messages put someone on stage (most of real chat types words), and anyone without another emote-only message for a minute walked off. And the page never reconnected to the relay after it dropped.
- **Now:** the relay's summary has `speakers`, everyone who said anything in the quarter second (once each, with the last emote they used, up to 150; `ChatAggregator`). The stage keeps a roster like dgg-radio's `chooseWatchers`: who spoke within the stay time, most recent last. People on stage stay while they're in it, and newcomers fill free spots, most recent first, paced. Someone who hasn't sent an emote shows as the one chat is spamming most at that moment; their own once they send one.
- **Settings in the gear** (remembered per browser, `lab.stage`): Who shows up (everyone who chats / only emote messages), Stays for (1–30 min after their last message, default 5), Arrivals (0.5–10 a second, default 2), When full (keep who's there, the default and dgg-radio's way / swap in newcomers, the quietest out after 12 s), plus Characters at most, names and verified messages as before. The note says how many are chatting within the stay time.
- **The live feed reconnects** by itself (1 s, then doubling up to 30 s), saying so while it waits.
- Tested: unit tests for `speakers` (96 pass; the flood test's summary limit raised to 14 kB for the 150 speakers); the simulator with no emote-only messages filled the stage at 2 a second to the 60 limit; the setting survived a reload; live destiny.gg chat filled 60 in 30 s; the page stayed connected through a server restart.

### Drafts from rinlux's clip folders, playing from Google Drive until trimmed (2026-11-10, deployed and imported)

StrawWaffle: the videos were already sorted into award folders on Drive, so use that for the empty awards, and "use the Google Drive previews in all places until rinlux provides the trimmed timestamps, then process the file and replace it". Folders that aren't awards get their own categories at the end.
- **Google Drive links** are a link type now (`google-drive`, `driveFileId()` in `src/lib/links.ts`). They embed in Drive's player (`/file/d/<id>/preview`), whole: it can't start or stop at a time. So until a clip is built, a Drive draft plays its whole video, everywhere clips play (voting, the big screen, the results). Once a clip is built, that replaces it, as for every other nominee.
- **Making the clip:** the library keeps which Drive file each of its files came from (`.drive-ids.json` in the library, written by `scripts/import-drive.py`; `driveId` on library items). A Drive nominee's clip section opens the library's copy of its video straight away, ready to mark and make. Its status says the site plays the whole Drive video until then.
- **New check `untrimmed-drive`** (warning): a Drive video without a built clip. A Drive link, a built clip or a picture now counts as media for `missing-media`.
- **The drafts:** `bun scripts/import-drive-drafts.ts <listing.json> [--dry-run]`, run in the app container. One draft per file, titled from its file name ("Draft from rinlux's clip folder."), New Emote titled with destiny.gg's spelling of the emote and in the compact layout:
  - into the empty awards: Cutestiny 2, Dankmemes 3, Derpstiny 4, Godstiny 3, Omegalul 4, REE 1, Shitshow 3, New Emote 11 (10 pictures and GSN), and 4 more for Yikestiny
  - new categories at the end: Bonus memes (8), DuckerZ (3), Other clips (9 loose files)
  - "2025 review" left out (last year's highlights)
  - pictures become the nominees' pictures (AVIF converted to PNG); videos get a frame a third in as their picture until the clip is made
  - it's one history entry, and undo removes all of it, including drafts added to existing awards (the import undo now also handles `added` nominees, not only new categories). A rerun skips what's there.
- **On the live site** (2026-11-10): the first run stopped at a 7.8 MB picture ("9ep no kings", over the 5 MB picture limit) after 47 drafts, before its history entry. Those were removed by hand (back to 22 awards and 159 nominees), the script was fixed (pictures over 5 MB are shrunk to 2400 px first, a failed picture no longer stops the run, and the history entry is written whatever happens), and the second run added all 55 with a picture each: 25 awards, 214 nominees, 44 untrimmed warnings, one history entry. Backups: `…-before-deploy.db` and `2026-11-10T00-22-48-834Z-before-drive-drafts.db`.
- **Cropping a clip's frame (StrawWaffle, after trying it):** "Use this frame as the picture…" now opens the same crop dialog as uploads (shape, position, zoom, size) with the frame at full size (`GET /api/admin/clip/frame`, admins only, nothing stored). The cropped picture is uploaded and remembers its frame (`thumbnailAt`), so the editor still says which frame it is. Portrait videos can be framed properly now.
- **Fixes after StrawWaffle tried it:** the frame used was the time rounded down to the second (pause at 7.8 s, get 7.0 s); it's the exact time now, to the hundredth (`at` and `thumbnailAt` take fractions). And on the big screen the drawn frames (the clip's frame, the sign, the results boxes) now hold still while a clip plays: the music is faded out but still playing underneath, so its beats kept them wobbling (`music.isDucked`). Measured: 3 shapes in 2 s with the music on, 1 while a clip plays, 3 again when it's paused.
- **Tested** on `dgga-lab` with the real listing and the Emote folder: 55 drafts, 44 untrimmed warnings, undo back to 22 awards and 174 nominees, redo to 25 and 229; the editor opened GSN's library copy; voting opened Drive's player (Drive itself doesn't load in the test browser, so its playback is to check live). 95 unit tests, 50 API tests.

### Two takes on the year in chat, and the wobble on the beat (2026-11-10, deployed)

rinlux on `/chat`: "cute! but maybe a bit busy … the sketch style … updates so fast on the top banner … break it up or just negative space to help highlight things". StrawWaffle asked for both directions as rough drafts, behind the admin lock, to pick from:
- **Lab → "Year in chat: calm"** (`src/lab/ChatCalm.tsx`, `/preview/lab#chat-calm`): a quieter cover (three headline numbers, the rest on one line), then each section leads with one highlight, big and centred with room around it, then two facts without boxes. Everything else (other cards, top-5 bars, tables, lists) is folded under "See all the numbers".
- **Lab → "Year in chat: story"** (`src/lab/ChatStory.tsx`, `/preview/lab#chat-story`): one highlight per full screen (30 screens: the numbers, each section's best cards, three greentexts), snapping as you scroll or with the arrow and page keys, dots on the right to jump, each section on its own background, and at the end "See all the numbers" (to the calm version).
- The live `/chat` page is unchanged until one is picked. Both drafts read the data through `/api/chat-review?preview=1`, so admins only.
- **The drawn frames' wobble follows the music now** (StrawWaffle: "could it match the beat of the music?"). `useBoil` in `sketch.tsx` moves to the next wobble on each beat of the beat map (about twice a second) and holds still between beats and when the music is off. It used to redraw 8 times a second all the time. This is everywhere a frame boils: the front page countdown, the year in chat's cover, the big screen's sign and clips. Measured: one shape over 2 s with the music off, three with it on.
- The lab now follows changes to its `#` address (typing `#chat-story` switches view).
- **Later the same day (StrawWaffle):** the big screen's award sign now always wobbles on the beat (it used to only during a winner moment), and so do the boxes drawn round the results bars (`Board` in `Results.tsx` redraws them with the next seed on each beat). The circle round the winner and the box round a voting pick stay still, so they stay readable. Muted music still plays silently, so the wobble carries on when muted; it stops only when the music is off.

### The year in DGG chat (2026-11-09, deployed)

StrawWaffle asked for a page from dgg-scs's report (`C:\Users\<user>\Desktop\dgg\dgg-scs\data\report-cache\year-in-review-2026.html`, data in `yir-2026.json` beside it), with a funny spin per entry, shown once the results are out, in the site's look.
- **`/chat` (`src/site/ChatReviewPage.tsx`)**, tab "Year in chat": a cover with the year in numbers, then emotes, combos, saying the streamers' names, who tagged whom, greentext, links, and law and order. Each section has highlight cards (an emote, a big handwritten number, a caption), bars that grow in, and lists or tables. Clicking any big emote fires a burst of it. The fine print lists the nicks not counted as tags (everyday words), as StrawWaffle asked; the rest of the report's method is left out.
- **Shown with the results:** `GET /api/chat-review` answers only in reviewing mode, or to admins with `?preview=1`, like the tally. The data isn't in the page's bundle, so it can't be read early. Visitors before then see "The year in chat comes out with the results". Admins see it in the "Results out" preview (`/preview/results/chat`, also in the preview menus). The front page's results panel has a "The year in DGG chat" button.
- **The data** is `src/archive/chat-2026.json`, made by `python scripts/build-chat-review.py <yir-2026.json> src/archive/chat-2026.json`. The numbers come straight from the report; what's shown and the captions are picked by hand in the script. **Left out on purpose:**
  - raw messages that are NSFW, NSFL, about real-world harm, or slurs: several "longest greentexts" (an explicit fanfic, a suicide joke, one naming RiN_LuX in a made-up abuse story), combo-breaking messages and ban reasons with slurs
  - Discord links (they expire: shown as "[self-destructed Discord image]"), NSFW links, and a link about an assault
  - artefacts: "@moderation" tagging "muted", and "Emote" as a tagged nick
- **Also on this branch (StrawWaffle):** the Lab tab is gone from the header, even in a preview; the lab is in the logo's preview menu and keeps its own row of tabs. The "Admin" chip in the user menu is now a link to the admin page.
- **Deployed** after a backup (`/data/backups/2026-11-09T22-58-23-696Z-before-deploy.db`). Live: `/chat` and `/preview/results/chat` 200; `/api/chat-review` 401 signed out, also with `?preview=1`.
- **For rinlux to look at:** the "Law and order" section names people mods punished (only light ones: RiN_LuX and JaydrVernanda muted by Bing, the most throttled, the most duels lost), and the page lists real nicks throughout.
- Tested: typecheck, 92 unit tests, 50 API tests (a new one: the year in chat is refused while voting and to non-admins in preview, and has no Discord links), and in the browser in light, dark and at phone width (no sideways scroll, every emote drawn, the bursts, and the locked notice for visitors).

### Next: the lab page (StrawWaffle's answers, 2026-11-09)

StrawWaffle wants the front page and the presentation to feel fun, quirky and wholesome. It gets built on an experimental page first (`/lab`, admins only) until rinlux approves. Order: the follow-ups above, merge and deploy, then the lab.
- **Music:** the dgg-karaoke menu track, "black lover (instrumental only)" by Tiny Ghost Studios. **StrawWaffle has approval to use it.**
  - Do both approaches: host our own copy and analyse it live in the browser (Web Audio AnalyserNode), and also precompute a beat and energy map from it.
  - Start on the first click at a low volume, with a volume bar and a mute button, remembered per browser, like dgg-karaoke.
  - Credit the track the way dgg-karaoke's menu footer does.
  - **Needed from StrawWaffle:** the audio file.
- **Emotes instead of icons** where they're clear, reacting to what you do. StrawWaffle suggests:
  - Klappa for clapping (the usual applause)
  - PepoG (taking notes) for survey-type parts
  - dgg-radio's music emotes for the music
  - Render them the way dgg-radio does (`emotes.md`): CDN `emotes.css`, emotes as background elements, sized with `zoom` or `scale`.
- **Chat characters in presentation mode:** chatters shown as emote "NPCs" walking around, clapping and doing emote combos.
  - **Only on the stream screen.** Presentation mode is for an allowlist of users, admins included, not the public.
  - **Names are shown.** Messages that aren't pure emotes are mostly dropped. People with a verifiable DGG connection (orbiters, friends of the stream, notable chatters, perhaps via flairs; see dgg-radio's `flairs.md`) could get their message shown briefly at the right moment, such as when they win an award.
  - **Built for a flood:** chat gets extremely busy during the awards. The server holds one connection to `wss://chat.destiny.gg/ws` (browsers are refused, so it's a relay, as in dgg-radio's `src/server/dgg-socket.ts` and `dgg-chat.ts`) and sends the page a small summary a few times a second. The page draws a capped number of characters on a canvas. Stress test it by replaying recorded chat at many times the speed.
- **Music-reactive animation** from the analysis: things on the page move to the track.

### The lab, first version (2026-11-09, deployed)

`/lab`, admins only: the page checks `/api/me`, and the chat socket and emote list check the session on the server. Test container `dgga-lab` (port 3600, image `dgga:lab`).
- **Music** (`src/lab/music.ts`, `MusicBar.tsx`):
  - The track is in `src/lab/assets/`, served at `/lab/black-lover.m4a` with byte ranges. An MP3 copy is used where the browser has no AAC (`canPlayType`).
  - It starts on the first click or key press at 25%. Volume, mute and "switched off" are remembered in localStorage.
  - The credit links the SoundCloud page. Visuals read the music before the volume, so they keep moving when muted.
- **Beat map:** `scripts/analyze-track.ts` (needs ffmpeg, so run it in the app image) works out per-band energy from an FFT, onsets from spectral flux, and the tempo. The result is `black-lover.beats.json` (26 KB, bundled into the page).
  - Autocorrelation alone favoured 80.7 bpm, with 117.5 and 123 close behind: a triplet feel at a coarse step. Fitting a beat grid to the onsets settles it at **120.0 bpm**, with 209 of 249 beats landing on an onset.
  - The page can animate from the map or the live analyser (`AnalyserNode`). Both are shown side by side to compare.
- **Emotes** come from destiny.gg's own `emotes.css` (linked from the CDN), as `<span class="emote NAME">` with dgg-radio's base rule and looping fix (`Emote.tsx`). All the names used exist in the catalogue.
- **Reactions** (`VoteDemo.tsx`, `Bursts.tsx`): a mock voting flow. Klappa bursts when you pick, Skip when you skip, PepoG heads the survey question, and CHEERSTINY plus Klappa when you finish. A row of dancing emotes (catJAM, AlienPls, pepeJAM, RainbowPls, GatoPls, RaveDoge, YAM, Listening) hops on the beat and swells with the bass.
- **Chat relay** (`src/server/lab/`):
  - One server connection to `wss://chat.destiny.gg/ws` with no Origin header (Bun's WebSocket client). It's opened only while a stage listens, closed a minute after the last one leaves, and reconnects with jittered backoff and a 30 s silence check.
  - `ChatAggregator` turns each quarter second into a fixed-size summary: message count, emote-only count, a reservoir sample of 40 emote-only messages (nick, emote, flair), the top 8 emotes, the running combo, and up to 3 messages from verified people.
  - Emote matching follows chat's rules (whole words, case-sensitive, the author's sub tier). Bots (`bot`, `flair11`) are ignored.
  - "Verified" = destiny.gg's **Verified** flair (`flair20`), Notable (`flair2`), Broadcaster (`flair12`), moderators, admins and the head mod (`VERIFIED_FLAIRS`).
- **Stage** (`Stage.tsx`, `chatFeed.ts`): chatters as their emotes with names in their flair colour. They walk at different depths, hop on the beat, and jump with combos ("×N C-C-C-COMBO").
  - "Winner moment" turns everyone into Klappa for 4 seconds. Verified messages show as speech bubbles when that option is on.
  - Characters are plain DOM elements moved per frame, never React state, capped (default 150). Whoever has been quiet longest makes room, and characters leave after a minute of silence.
  - The simulator floods the same aggregator in the browser at up to 5,000 messages a second, with combos and the odd verified message.
- **Measured:** the aggregator handles 100,000 messages in 171 ms (`tests/lab-chat.test.ts`, about 580k a second). In Chromium the stage holds **60 fps at 3,000 messages a second** with 150 characters, and the aggregator takes about 1 ms per quarter second. The live relay connected to the real chat.
- **Still to do:** presentation mode for an allowlist (not just admins); deciding which emotes go where on the real pages; the real front page and presentation design (rinlux).

### The lab, cozy redesign (2026-11-09, deployed)

StrawWaffle's visual reference: screenshots of destiny.gg with a **community-made skin** (not the official design; StrawWaffle asked to treat it as a skin). Only the admin page keeps its own look.
- **Look** (`src/lab/lab.css`): cream (light) or navy (dark), colours sampled from the screenshots. Soft panels have 22 px corners, a 2 px border and a solid 5 px shadow underneath. Chunky rounded buttons sit on a 4 px shadow and press down when clicked; the primary is teal. Small rounded chips (coral, green, cream), and the bundled Nunito font (`@fontsource-variable/nunito`, no Google request).
  - **No leaf pattern** (StrawWaffle): faint emote silhouettes sit behind the page instead (`EmoteBackdrop.tsx`). They're real emotes from destiny.gg's stylesheet, flattened to one colour by a CSS filter, very faint, and frozen. Only transparent emotes are used; photo emotes would show as rectangles.
- **Theme:** system, light or dark, remembered (`theme.ts`). The button cycles through them.
- **Layout** (`Lab.tsx`): a blue header bar with a "DGG Awards" wordmark pill, tabs (Voting, Big screen, Sound check, kept in the URL hash), round music controls and the theme button. The music credit sits in the footer.
- **Voting:** the real (sample) nominees with pictures, one award at a time, with "Your ballot" progress on the left (Klappa for voted, "skipped").
- **Big screen:** laid out like the reference's stream and chat.
  - The stage is framed and theme-aware: day sky and green hill in light, purple night in dark, with the award on a cream sign.
  - Under it, an info card with chips (Presenting, msg/s, emote-only/s, feed, aggregator time), the award title, "Winner moment" and folding stage settings.
  - On the right, a chat column: sampled characters as "nick: emote", verified messages highlighted, and the combo in coral italics.
  - Names use per-theme flair colours. The stage starts at 60 characters, because 150 with names was a wall of text.

**Ideas from StrawWaffle, not built.** Several need rinlux's say first, since they are in charge of these decisions:
- **More roles** than admin, e.g. moderators or editors who can only edit nominees.
- **Lock the site behind sign-in** before voting, with a countdown to the voting date.
- **Let chosen people preview** the reveal page or other pages.
- **Where voters are:** an IP lookup for regions, asking voters directly, or asking permission before a lookup or browser location. Privacy matters here, and it ties in with the privacy page (feature 6).

## Open questions

- ~~**R2 bucket for clips.**~~ **Set up 2026-11-09:**
  - Bucket `dgg-awards-media`, location hint Eastern North America, Standard class.
  - Public at `https://dgg-awards-media.strawwaffle.dev`, a custom domain cached by Cloudflare. It isn't on `r2.dev`.
  - Account API token with Object Read & Write on that bucket only. The key ID and secret are only in the live `.env`, and all five `R2_*` settings are set there.
  - **Verified:** a real clip built into R2 played on the visitor page from the custom domain, with seeking. The test files were deleted afterwards, so the bucket is empty.
  - The Cloudflare "token value" and the jurisdiction endpoints aren't used: the S3 API only needs the key ID and secret, and the bucket has no jurisdiction.
- **Real 2025 results for the archive:** ask rinlux whether they have the 2025 production database, an export or the final numbers. The zip had none, and the live site shows fake votes. Fallbacks are rebuilding from the stream (incomplete, with garbled captions) or archiving the nominees and winners only.
  - **The 2025 code double-counted** (found 2026-11-09). A nominee in several categories got the votes from all of them, because votes joined nominees on id only. On the stream that would have affected Hasan Piker, Asmongold, Legal Mindset and "Destiny Uses his Premonition Powers". With seeded data it inflated Brainlet's total by 46% and changed its winner.
  - The zip predates the stream version, so the live 2025 site may or may not have had the bug. With rinlux's raw votes, the archive can show the **correct** results. Ask whether the announced winners match a correct count.
  - **Follow-up, StrawWaffle wants to come back to this once the current work is done:** double-check the bug and the fix.
    - Reproduce it on the original code (`dgga-base`, port 3100) against the fixed code.
    - If the 2025 votes turn up, recount them both ways and compare with the winners announced on stream.
    - The fix is the composite join in `votesRelations` in `src/lib/data/schema.ts`, covered by the results snapshot in `tests/api.test.ts`.
- **What rinlux thinks is missing** compared with the live 2025 version.

## Stack upgrade (branch `stack-upgrade`, merged into `main` 2026-11-09)

Branched from `main` at `13eb653`. The worktree `.claude/worktrees/stack-upgrade` can be removed once merged.

What it contains, one commit per step:
1. **Tests.** `tests/api.test.ts` (29 HTTP characterization tests with 2 snapshots) and `tests/visual/` (12 full-page Playwright screenshots, pixel-compared). Both were written against the original code first, and they recorded its behavior, including 2 bugs that were then fixed in step 5.
2. **Dependencies to latest, and Bun 1.3 → 1.4.** React 19.3, Tailwind 4.3, radix-ui 1.8, TanStack Query 5.107. Tailwind 4.3 changed its default font list, so the 4.1 list is pinned in `src/index.css`.
3. **TypeScript 7 type checking** (`bun run typecheck`). Also fixed the `build` script, which pointed to `build.tsx`.
4. **Hono, Zod and a typed client.**
   - The API lives in `src/server/`: `app.tsx`, `routes/{auth,public,admin}.ts`, `schemas.ts` and `middleware.ts`.
   - Bun still serves the two HTML pages, and everything else goes to `app.fetch`.
   - The frontend calls the API through `hc<AppType>` (`src/lib/client.ts`, `src/lib/queries.ts`), so request and response types are inferred from the server, not written by hand.
   - The compiler then caught wrong types: config times are strings, and session dates arrive as strings.
   - `submitVote` now waits for its request to finish.
5. **Fixes StrawWaffle approved:**
   - `/api/admin/import` now requires admin.
   - Admin vote paging works.
   - Five emote filenames now match DGG's current emote names: EatFresh, GAGAGA, mhm, peepoHug, PepoTurtle. They only matched before on case-insensitive Windows.
   - The results page shows the DGGer banner. It used to check the wrong field and point at a missing `.png`.
   - The admin tabs have no focus outline. Tabs activate on focus, so the focused tab is always the selected one.
   - New `tests/data.test.ts` checks that every referenced image exists with exact case.

Results:
- Through steps 1–4, all 29 API tests passed unchanged, and pages were pixel-identical to the original, except a focus outline on the admin tabs.
- After step 5, the only visual changes are the fixed emotes and the banner.
- `tsc` is clean.
- Dev mode (`bun --hot`) works.

Run `bun test tests/data.test.ts` on Linux, for example through the oven/bun image.

How to test (Docker only, network `dgga-test`):
- Run `dgga-mock` (the stand-in) and the app containers with `ADMIN_USERNAMES=Tester` and the `dev-client`/`dev-secret` credentials. See `tests/run.sh` for the expected setup.
- `bash tests/run.sh <app-container> --ci` runs the API tests.
- `bash tests/visual/run.sh capture <app-container> <name>`, then `bash tests/visual/run.sh compare <a> <b>`, compares screenshots.
- `tests/reset.sh` wipes users, sessions and votes and reseeds, so every run starts from the same state.
- The screenshot script pins everything else that would vary: external requests are stubbed, animated images are swapped for a still, the clock is frozen, and the app is always reached as `app.test`.

Test container commands, from Git Bash. Recreate any that are missing, and run the build from the folder under test (the repo or a worktree):

```bash
export MSYS_NO_PATHCONV=1
docker network create dgga-test
REPO='C:\Users\<user>\.t3\projects\dgg-awards'
# Login stand-in and fixture server (nginx, because ffmpeg needs byte ranges)
docker run -d --name dgga-mock --network dgga-test -p 127.0.0.1:8790:8789 -e PORT=8789 \
  -e DGG_CLIENT_ID=dev-client -e DGG_CLIENT_SECRET=dev-secret \
  -v "$REPO\dev\dgg-oauth\server.mjs:/srv/server.mjs:ro" node:22-alpine node /srv/server.mjs
docker run -d --name dgga-files --network dgga-test \
  -v "$REPO\tests\fixtures:/usr/share/nginx/html:ro" nginx:1.27-alpine
# An app under test: build an image, then run it with a name and port
docker build -t dgga:new "$REPO"   # or the worktree folder
docker run -d --name dgga-new --network dgga-test -p 127.0.0.1:3200:3000 \
  -e DGG_CLIENT_ID=dev-client -e DGG_CLIENT_SECRET=dev-secret \
  -e DGG_ORIGIN=http://dgga-mock:8789 -e DGG_AUTHORIZE_ORIGIN=http://localhost:8790 \
  -e DGG_REDIRECT=http://localhost:3200/oauth -e AUTH_SECRET=test-secret-test-secret \
  -e ADMIN_USERNAMES=Tester -e MEDIA_URL=https://cdn.dgg.events/ dgga:new
```

`dgga-main` (port 3400) is the same with the live image `dgg-awards-app`, and `dgga-base` (3100) is the original code (`dgga:baseline`). Tests must never use the real R2 settings: without them, test containers store clips locally.

## Planned features (1–4 done; see each item)

Order StrawWaffle gave: preview to rinlux first, then discuss, then these.

1. ~~**Switch to real DGG login.**~~ Done 2026-11-09 (see Current state).
2. ~~**Dependency upgrades.**~~ Done on `stack-upgrade`.
3. ~~**Regression tests, then end-to-end type safety.**~~ Done on `stack-upgrade`.
4. **Admin editing with preview**, for an allowlist of DGG accounts. It should cover editing nominees and categories, previewing how the site looks, and previewing the results reveal. StrawWaffle wants this to make setup easy for the organizers. Build it on a reworked nominee model that adds a date, a link type and clip start and end times, plus checks that reject bad links, wrong-year dates and duplicates. This is the first hill-climbing step.
   - **Editor built in step 4** (merged and deployed 2026-11-09 with step 3):
     - **Nominees tab:** `src/admin/components/editor/` has categories on the left with error and warning counts. A category shows its title, description and voting style (or the site default), then its nominees. Each nominee opens a form with an explicit Save. The old tab saved on every keystroke.
     - **Nominee form fields:** title, date, description, source link (detected type shown, with an override), clip start and end in m:ss, layout and image. That nominee's check results show in the form, and a "Viewers get: YouTube video at 1:00" preview shows the link visitors will see.
     - **Clip section in the form:** build or rebuild with live status (the list polls every 2 s while a clip builds), preview the clip and "Use this frame as the thumbnail", or upload a thumbnail.
     - **DGG profile cards:** for `dgg-profile` links, load the card (photo, tier, team, member since, bio, signature), with "Use bio as the description".
     - **Configuration tab:** now has the award year and default voting style. Also fixed: the timing fields could stay empty, because their `defaultValue` was set before the config had loaded.
     - **Preview:** the admin header links to `/?preview=voting` and `/?preview=results`. Signed-in admins see that page with a banner, and everyone else sees the real mode. `GET /api/vote/results?preview=1` is admin-only, and `/api/me` now includes `admin`.
     - **Verified in the browser:** editing Peter Miller (clip 1:00–1:15 and a date) cleared his warnings, building the clip went to Ready on its own, picking the 9 s frame updated the thumbnail, and the results preview worked while public results stayed 401.
     - **Adding:** "New category" under the category list and "New nominee" in each category take just a title (plus an optional link). The id comes from the title (`src/lib/ids.ts`, with `_2`, `_3`… if taken), and the full form opens next. Endpoints: `POST /api/admin/categories` and `/api/admin/nominees` (JSON). The Management tab that had the old forms was removed in the admin pass (see below); its server routes remain.
   - **Nominee model and checks: done on branch `worktree-nominee-model`** (step 1). The new columns are `date`, `linkType`, `clipStart` and `clipEnd`. `src/lib/links.ts` and `src/lib/nominee-checks.ts` hold the logic, `GET /api/admin/checks` and `bun scripts/check-nominees.ts` report problems, and the config gains `awardYear`. The 2025 data scores 0 of 174 clean, with 25 errors and 317 warnings. When deploying, also set `awardYear` to 2025 in the live database, because the seed only sets it for fresh databases.
   - **DGG profiles for chatter nominees** (step 1, StrawWaffle's idea).
     - `destiny.gg/u/<name>` is the "membership card". The `dgg-profile` link type is not a bare link.
     - `src/server/dgg-profile.ts` reads name, photo, sub tier, team, member since, bio and the hand-drawn **signature**. There's no API, so it parses the `id-card__*` classes. Nationality, gender and age are deliberately not read.
     - The signature is rebuilt from its path data only, because SVG can carry scripts.
     - `GET /api/admin/dgg-profile/:name` returns 404 for unknown users and 502 if destiny.gg fails.
     - Photos are one of 8 presets, so they say little about the person. The signature and bio are the personal parts. Use them in the chatter card design.
     - Not stored yet: storing needs the media storage from step 3.
   - **4a. Voting style, decided 2026-11-09.** Single pick or ranked, set **per category**, with a **site-wide default** for new categories. Ranked votes are counted by **instant runoff**, and the results page can show the rounds. This needs a schema change: votes get a rank, and the primary key becomes (uid, categoryId, optionId). Lock a category's style once it has votes.
     - **Done on the branch (step 2):**
       - `src/lib/voting.ts` does the instant-runoff counting. Ties for last place are broken by earlier rounds, nominees with no votes are dropped together, and ballots that run out of choices are counted as exhausted.
       - Migration 0003 had to be fixed by hand. drizzle-kit copied a `rank` column that doesn't exist yet, which SQLite would have filled with the text "rank".
       - `POST /api/vote` takes `{category_id, ranking}` for ranked categories, `GET /api/vote/ballots` returns a voter's ballots, and `PATCH /api/admin/settings` sets `defaultVotingStyle` and `awardYear`.
       - A category's style is locked after its first vote. Before the default changes, every category that already has votes gets its current style locked in.
       - Results for ranked categories include `runoff.rounds`, and nominees are ordered by when they were eliminated.
       - `seed.ts --ranked <ids>` generates fake ranked ballots.
       - **There's no ranked-voting interface yet.** That comes with the voting page redesign.
   - **4b. Downloaded clips, decided 2026-11-09.**
     - Use **yt-dlp**, not Cobalt. An admin enters the source URL plus start and end times, and the server downloads just that segment (`--download-sections`) and converts it to an mp4.
     - **Admins can choose the thumbnail**, either a frame from the clip or an uploaded image.
     - The site plays clips in its own `<video>`: no looping, and it stops at the end.
     - **Always link the original source at the clip's start time** (e.g. `&t=83`), so viewers can get the full context.
     - The 2025 site never did this. It embedded YouTube and Streamable by id.
     - **Built in step 3** (merged and deployed 2026-11-09):
       - **Image:** ffmpeg and yt-dlp, which is pinned and checksum-verified in the Dockerfile. Bump `YT_DLP_VERSION`/`YT_DLP_SHA256` when sites break it. yt-dlp uses Bun as its JavaScript runtime for YouTube.
       - **`src/server/clips.ts`:** a one-at-a-time background queue. Each job downloads the section with yt-dlp, converts it with ffmpeg (≤720p, H.264/AAC, fast start) and takes a thumbnail at 1/3 of the clip. Its status lives on the nominee, and unfinished jobs resume on restart.
       - **`src/server/storage.ts`:** local storage under `MEDIA_DIR=/data/media`, served at `/files/...` with byte ranges. Setting `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_PUBLIC_URL` switches to R2, which uses Bun's S3 client but hasn't been tested against a real bucket yet.
       - **Admin endpoints:** `POST /api/admin/clip`, `/thumbnail` (a frame at a given second) and `/thumbnail/upload` (re-encoded to JPEG, so only our own output is served).
       - **`ClipEmbed`:** the thumbnail opens a player that doesn't loop, with "↗ Full context: YouTube video at 1:00" linking to the source at the start time.
       - **Verified:** a real YouTube clip, 15 s, built in 16 s. It plays in the browser, stops at the end, and the link goes to `&t=60s`.
       - **No admin form for clips yet.** That's step 4.
       - **Tests** need the `dgga-files` container (nginx serving `tests/fixtures`, with byte ranges). See `tests/run.sh`.
   - **Scale.** 2025 had about 67,000 votes in 3.5 days (stream at 3:53, the caption is garbled as "67,44"), so roughly 3,000 voters.
     - Serve clips from **Cloudflare R2**, not the home tunnel. Cloudflare's free CDN terms restrict video, and the home upload couldn't handle hundreds of GB.
     - Compute results once when voting closes and serve that copy. Today every request recounts all votes.
     - Stored thumbnails also remove the per-visitor YouTube oEmbed calls, which get rate-limited.
   - Nomination timing isn't urgent (StrawWaffle, 2026-11-09).
5. **Re-pull emotes from the DGG CDN:** `https://cdn.destiny.gg/emotes/emotes.json` and `emotes.css`. Some emotes are sprite sheets or animated by CSS transforms, so a plain `<img>` won't show them correctly. DGG-Radio's `emotes.md` explains this and has a working approach to reuse.
6. **Privacy page** saying exactly what's collected (DGG id and name, IP and user agent per vote) and why, with a retention plan. Do this when StrawWaffle lifts the privacy deferral.
7. **Cloudflare bot signals:** compare results with and without suspected bot votes (shared IPs, new DGG accounts) and show both.
8. **Archive of past years** (StrawWaffle's idea, 2026-11-09). **Backlogged until the complete 2025 vote data is found.** Without full, correct counts there's nothing trustworthy to publish: the zip had no votes, the stream captions are incomplete, and the 2025 code double-counted (see Open questions).
   - Serve `/archive/<year>` from a frozen file in the repo holding that year's nominees, images, final counts and winners. Render it with the results view, fully revealed.
   - No live database or voting code is involved, so it keeps working as the site changes.
   - Start with 2025 only once its raw votes are in hand, recounted with the fixed code.

## Backlog: fixes from the 2025 stream

Source: StrawWaffle's brief, based on the awards stream transcript. Each fix needs StrawWaffle's go-ahead before work starts.

Timestamps are for the stream video, accurate to about 45 s: https://youtu.be/OXG1hRWTAf0 (append `?t=SECONDS`).
- Transcript: `C:\Users\<user>\Desktop\Workshop\results\youtube-transcript-search\20261109-022658-transcript-the-2025-destiny-dgg-awards\transcript.txt`
- Method video transcript (Theo, "Agents Sucked At UI"): `...\20261109-022933-transcript-agents-sucked-at-ui-until-today\transcript.txt`

Problems, most common first:

1. **Links open a whole VOD, channel or subreddit instead of the moment** (15:41, 18:48, 22:04, 40:06, 41:46). Many of the 97 URLs in `data.ts` are channel or profile links. This is mostly a data problem.
2. **Unclear what's clickable or what a click does.** The ↗ arrow didn't open a new tab (8:53). He didn't know there were clips (10:10, 37:45). A click played an unexpected sound (1:02:53). The heart in the acknowledgements looks clickable but isn't (2:23:25).
3. **Video playback.** Clips are about a minute each (12:29). A winner video restarted (34:32–36:53) and another looped from the start instead of showing the ending (1:07:31). Too much time spent on videos (46:47). Fullscreen would cover his stream camera (1:05:56).
4. **Nominees from the wrong year, missing or duplicated.** "Was this this year?" (1:14:18, 1:20:57, 1:42:55, 2:07:31). The Destiny–Duza debate is missing (1:17:24). The new-emote winner is from 2024 (1:53:07). Two categories have nearly identical titles (1:35:04).
5. **Controls and layout.** "Reveal all but last three" did nothing (1:32:39); that code isn't in the zip. Layout and zoom trouble at the start (7:14). Too much empty space at the bottom (2:22:36).
6. **Missing content and small mistakes.** A nominee with no video (29:53). A missing image (56:25). A percentage with no readable label (1:30:19). "DG" vs "DGG" capitalization (34:32). Emote nominees have no explanation (1:50:51).

Fix priorities from the brief:
1. Link to the exact moment: timestamped YouTube links, or embedded clips with start and end times.
2. Label every link with what it is ("▶ clip 0:45", "↗ Reddit post"). External links open in a new tab, nothing clickable-looking is dead, and there are no surprise sounds.
3. Clips stop at the end instead of looping, include the ending and are short. Add a presenter mode that leaves room for a stream camera.
4. Rebuild a working "Reveal all but last three".
5. Show each nominee's date and add an eligibility check (no events or emotes from previous years).
6. Clean-up: images, labels, duplicate titles, scroll space, DGG capitalization, emote explanations.

Method (from the Theo video): hill climbing.
- Turn the problems above into automated checks that fail until each one is fixed. For example: no bare channel or subreddit links, reveal-all reveals N−3, clips have an end time, every nominee has a date, image and label.
- For visual polish, have 2–3 reviewers from different model providers score screenshots against a before shot and a reference site. Don't tell them the target score, and use a fresh context for each review.
- Watch for drift (for example, the design going grey) and stack the work in PRs.

## Reference material

- **jadseya.com/2025/vote/released/**, the site rinlux likes (screenshotted 2026-11-09):
  - **Look:** dark, with gold foil lettering and ornate frames. Each award title is a big tilted sign hanging on ropes, pulled up by a hand-drawn character of the streamer.
  - **Flow:** a start page with a playful welcome, then one award per page with Back/Next. A collapsible left sidebar groups awards into sections with progress counters ("Games 0/6", "Moments 0/10"), and it ends with survey questions and "Done".
  - **Nominees** are tall poster cards in a row, image filling the card, title in heavy italic at the bottom. A rank badge ("1st") sits on the card.
  - **Voting:** ranked, counted with a **Condorcet** method, not instant runoff. You can rank one or all nominees and skip whole awards, and change votes any time until voting closes. Settings offer a "simpler ranker" where you type numbers instead of dragging.
  - **Extras:** achievement popups (gamification), a time-zone setting ("Joe time"), personal results and an optional public ballot after the stream, and a survey section.
  - Clip awards say "Click nominees to see the clip!" on the card row.
- **StrawWaffle's visualization article:** (not public yet) (work in progress). For the results page:
  - Use sorted horizontal bars starting at zero, with name, count and percentage labelled on each bar.
  - Show the vote total per category, and use one visual emphasis for the winner.
  - Put "with" and "without" suspected bots side by side, and explain how bots were identified.
  - Keep the colours safe for colourblind viewers, and offer a data table.
- **DGG-Radio:** `C:\Users\<user>\Desktop\dgg\dggradio`. Source of `dev/dgg-oauth`, the OAuth research and the emote notes. It also has a compose and tunnel setup like this one.
