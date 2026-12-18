# Sharp or Square: Bowl Season 2026-27 ATS Pick'em

One pick per bowl game: either team against the spread, the over, or the under.
49 games are loaded: 37 bowls, the 11 College Football Playoff games, and the Army-Navy Game (Dec 12).

## Files changed from the March Madness version

| File | Status | What it does |
| --- | --- | --- |
| `src/App.jsx` | replaced | The whole site, rebuilt around bowl games instead of tournament rounds |
| `src/bowls.js` | new | Every bowl game: ESPN game ID, teams, logos, kickoff, opening line |
| `src/styles.js` | new | The site's styles (moved out of App.jsx) |
| `api/sync.js` | new | Pulls lines and final scores from ESPN and locks lines at midnight |
| `api/storage.js` | updated | Same as before, plus reading several keys in one request |
| `vercel.json` | updated | Adds the nightly job that locks lines |
| `index.html` | updated | Page title and football icon |

`package.json`, `vite.config.js` and `src/main.jsx` are unchanged.

## Right after a fresh deploy

1. Open the site and log in as `commissioner` with the password you want. The first person to log in with that username claims it, so do this before sharing the link.
2. Go to COMMISH and press **PULL LINES & SCORES NOW**. The badge should turn to CONNECTED.
3. Share the link. Everyone creates a new account. Last season's accounts are not carried over.

## How accounts were cleared

This season stores everything under a new name (`bowl26`) in the database. The site starts empty: no players, no picks, no chat. March Madness data is left untouched in the database and is simply not used.

## How lines work

- Source: ESPN's public scoreboard feed, which carries DraftKings odds. Army-Navy is a regular season game, so `api/sync.js` pulls it from a second feed listed in `EXTRA_FEEDS`. Add another non-bowl game the same way: one row in `src/bowls.js`, one entry in `EXTRA_FEEDS`.
- A game's line keeps updating until **12:00 AM Pacific on the day of the game**. The first pull after that moment locks it. A locked line never changes.
- A nightly Vercel job (`vercel.json`, 08:00 UTC, which is midnight Pacific) does the locking pull. On the free Vercel plan it can run up to 59 minutes late, so the locked line is the DraftKings line from between 12:00 and 1:00 AM Pacific.
- Backup: any visit to the site also triggers a pull (at most once every 5 minutes, once a minute while games are live). If the nightly job ever misses, the first pull that morning locks the last line captured before midnight.
- The commissioner can pull on demand with **PULL LINES & SCORES NOW**, and can type in any line by hand. A hand entered line is final and beats the feed.

To lock on Eastern time instead, change `POOL_TZ` to `America/New_York` in both `src/App.jsx` and `api/sync.js`, and change the schedule in `vercel.json` to `0 5 * * *`.

## How picks and scoring work

- Picks lock at each game's kickoff. All times on the site are Pacific.
- Before kickoff, each option shows a faded bar and a percentage. The two team bars are tinted in each team's color and split the spread picks between them (70% and 30%, for example). The over and under bars split the total picks the same way. Your own pick gets a stronger bar, a colored border and a check mark, and the other options fade back. It never shows who picked what. Team colors live in `TEAM_COLORS` in `src/bowls.js`.
- After kickoff, everyone's picks for that game show up on THE BOARD (grid, by game, or by player). The Board opens on **All games**, one grid with every game across, and the Games menu filters it down to a single day. The commissioner sees every game on the board, including ones that have not kicked off.
- When ESPN marks a game final, the site grades it against the locked line: 1 point for a win, 0.5 for a push, 0 for a loss.
- A game with no pick counts as zero and makes that player ineligible for last place money.
- Only games listed in `src/bowls.js` are in the pool. ESPN's postseason feed also carries FCS playoff games, and the site ignores those.
- Every pick is saved with the time it was made and the line showing at that moment. The commissioner sees both under COMMISH > EDIT PICKS, which settles any "what line did I bet" dispute. Picks made before Dec 18, 2026 have no recorded time.
- **Count missed picks as a loss** (a button on each game under COMMISH > LINES & SCORES): anyone with no pick on that game gets a loss instead of a missed game, so they stay eligible for last place. It was used for the Celebration Bowl (Dec 12), where it was unclear whether the game counted.
- For a disputed line, the Spread result menu on a game has **Both teams win (line dispute)**: everyone who took either team gets the win, and over and under are graded as usual. It was used for Kennesaw State vs Tulsa (Dec 15), where the line moved from 6.5 to 4 before it locked.

## Money

- Buy-in is $30 (`PAYOUT_INFO.buyIn` in `src/App.jsx`).
- 3rd place gets the buy-in back. The rest of the pot splits 55% to 1st, 25% to 2nd, 20% to last.
- COMMISH > PAYMENTS tracks who has paid, with a note per player and running totals. Players cannot see that tab.

## Commissioner tools

- **LINES & SCORES:** pull from ESPN, set a line by hand, enter a final score by hand, set who covered and whether the over or under hit, or exclude a game (for a canceled game, or one you do not want to count).
- **PAYMENTS:** mark players paid or not paid.
- **USERS:** reset a player's password, remove a player.
- **EDIT PICKS:** change any player's pick.
- **RESET:** wipe players, picks, payments and chat.

## Playoff games

The quarterfinals, semifinals, and title game show as TBD. As ESPN fills in the teams and DraftKings posts a line, the games open for picks on their own.

## Hosting notes (unchanged)

- Vite + React front end, Vercel serverless functions in `api/`, data in Upstash Redis through `@upstash/redis`.
- The database connected for March Madness keeps working. No new setup is needed.
