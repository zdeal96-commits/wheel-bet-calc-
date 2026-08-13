# Wheel Bet Sheet

A mobile-first, static golf wheel calculator designed for GitHub Pages.

## What it does

- imports Squabbit-style CSV files with player names, totals, and Hole1-Hole18
- merges repeated Squabbit exports by player name so partial scorecards can update throughout the round
- creates every unique two-player field matchup once
- lets the organizer exclude a player or one specific pairing
- applies a per-person dollars-per-stroke bet and per-person stroke cap
- shows hole-by-hole best-ball scorecards in expandable audits
- creates a full wheel-player ledger and individual player receipts
- calculates completed pairings immediately while clearly marking unfinished matchups and totals as pending
- nets the whole event into a short payment list with a $0 balance check
- stores edits locally and embeds a compact, mobile-friendly copy of the current wheel into share links
- includes a synthetic 12-player demo with realistic 18-hole scorecards

## Publish with GitHub Pages

The production site is the `site/` folder. In the repository settings, choose **Pages > Deploy from a branch**, select the default branch, and choose `/site` if your GitHub plan supports a custom folder. Otherwise copy the contents of `site/` to the repository root or a `docs/` folder and select that folder.

No build step or server is required.

## Run locally

Serve the repository over HTTP and open `site/`. The app uses browser modules, so opening `index.html` directly from the file system is not recommended.

## Verify the math

Run:

```sh
node --test tests/logic.test.mjs
```

The included regression test verifies the synthetic 12-player wheel, checks all unique matchups, and confirms the final balance is exactly $0.
