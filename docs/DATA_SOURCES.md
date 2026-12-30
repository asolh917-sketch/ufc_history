# UFC archive data sources and verification rules

Snapshot target: **22 December 2026**. Scope: completed men's UFC divisional title bouts only, including undisputed, interim and vacant-title bouts. Ordinary non-title fights, women's divisions and BMF-only contests are excluded.

## Source hierarchy

1. **UFC.com event/result pages and official scorecards** — preferred authority for event date, matchup, outcome, method, round/time, title context and judges' cards. Each known manually checked 2026 bout includes an official UFC page link in `data/fights.json`.
2. **UFCStats.com** — detailed fight records and statistics. Its fight-type marker identifies a title contest and its detail pages can provide participants, result, method, round, time and statistical totals. UFCStats often labels a bout generically as a title bout; it does not always distinguish an interim title or a vacant belt. The importer therefore does not guess this classification.
3. **Men's championship lineage table on Wikipedia** — secondary discovery source for champions, title-winning bouts, listed defences, reign lengths and interim-to-undisputed promotions. It is used to discover records and chronology, not as final authority for detailed fight results.
4. **Wikimedia Commons** — optional local fighter portraits only when the file's licence and attribution metadata meet the downloader's accepted licence rules. Every stored portrait should have a manifest entry.
5. **Wikipedia page-summary API** — a convenience for short profile biographies/descriptions. It is not treated as the final authority for physical stats or fight results.

## Import order

Run this from the folder containing `package.json`, with internet access:

```bash
npm run archive:refresh
npm run portraits:download
npm run archive:audit
```

The refresh runs, in order:

1. `scripts/applySupplements.js` — merges manually checked edge cases.
2. `scripts/importWikipediaHistory.js` — discovers title wins, listed defences, current champions and reign chronology from the eight men's division tables.
3. `scripts/importUfcStatsTitleFights.js` — scans UFCStats event cards and individual title-bout pages. It is resumable, uses event-card marker detection where available and falls back to detail-page inspection for older event pages. It enriches method, round/time, fighter profile URLs and available statistics.
4. `scripts/importFighterProfiles.js` — enriches champion biographies, UFC records and available physical details.

Then the portrait downloader searches Wikimedia Commons for reusable licences and stores credits in `public/images/fighters/manifest.json`.

## Data-status meanings

- `verified`: fight result details were imported/checked from a detailed result source. This does not mean every scorecard or optional field is available.
- `partial`: the fight or lineage was discovered, but important result details still need review.
- `needs-review`: the record exists but classification or detail confidence is incomplete.
- `titleType: unclassified`: a source confirms it is a title fight, but the importer cannot safely decide whether it was undisputed, interim or vacant.

Do not change a status to `verified` just to make the audit look complete. Open the source and verify the actual record first.

## Reign rules

- Winning an interim title creates an interim reign.
- A later promotion to undisputed champion is a title-status transition, not another fight record.
- A fighter who wins a vacant belt begins an undisputed reign marked `wonFromVacant: true`; the championship bout itself remains `titleType: vacant`.
- Reign duration is derived from the duration published in the lineage table when available. Dates derived from a duration should still be checked if a more precise official vacating/stripping date is available.
- A defense count is based on the source's reign table and may need manual review where a draw or no-contest retained the belt.

## Portrait rules

The project distinguishes between:
- a local, reusable portrait stored in `public/images/fighters/` with full source/licence credit;
- an existing externally hosted UFC athlete image link;
- a browser-time Wikipedia thumbnail fallback, which is not bundled and is not a guarantee of an openly reusable licence.

Before public deployment, review `docs/IMAGE_CREDITS.md` and `public/images/fighters/manifest.json`. If no portrait has a clear source/licence, keep the designed initials fallback rather than copying a random image.

## Current men's titleholders at the snapshot

The official UFC rankings and titleholder pages checked for this snapshot list:

- Heavyweight — Ciryl Gane
- Light Heavyweight — Carlos Ulberg
- Middleweight — Sean Strickland
- Welterweight — Islam Makhachev
- Lightweight — Justin Gaethje
- Featherweight — Alexander Volkanovski
- Bantamweight — Petr Yan
- Flyweight — Joshua Van

Official reference pages: [UFC Rankings](https://www.ufc.com/rankings) and [UFC Athletes / Titleholders](https://www.ufc.com/athletes?redirect=no).
