# 2026 men's divisional championship audit

**Snapshot: 22 December 2026.** The archive scope is limited to men's UFC divisional title bouts: undisputed, interim and vacant-title contests. Ordinary non-title bouts, women's title bouts and BMF-only contests are excluded.

## Completed 2026 men's divisional title bouts in the checked-in starter dataset

| Date | Event | Division / status | Bout | Result |
|---|---|---|---|---|
| 24 Jan 2026 | UFC 324 | Lightweight / interim | Justin Gaethje vs Paddy Pimblett | Gaethje, unanimous decision, R5 5:00 |
| 31 Jan 2026 | UFC 325 | Featherweight / undisputed | Alexander Volkanovski vs Diego Lopes | Volkanovski, unanimous decision, R5 5:00 |
| 11 Apr 2026 | UFC 327 | Light Heavyweight / vacant | Jiří Procházka vs Carlos Ulberg | Ulberg, KO, R1 3:45 |
| 9 May 2026 | UFC 328 | Flyweight / undisputed | Joshua Van vs Tatsuro Taira | Van, TKO, R5 1:32 |
| 9 May 2026 | UFC 328 | Middleweight / undisputed | Khamzat Chimaev vs Sean Strickland | Strickland, split decision, R5 5:00 |
| 14 Jun 2026 | UFC Freedom 250 | Heavyweight / interim | Alex Pereira vs Ciryl Gane | Gane, TKO, R2 1:27 |
| 14 Jun 2026 | UFC Freedom 250 | Lightweight / undisputed | Ilia Topuria vs Justin Gaethje | Gaethje, TKO (corner stoppage), R4 5:00 |
| 15 Aug 2026 | UFC 330 | Welterweight / undisputed | Islam Makhachev vs Ian Machado Garry | Makhachev, unanimous decision, R5 5:00 |
| 19 Sep 2026 | UFC 331 | Flyweight / undisputed | Joshua Van vs Alexandre Pantoja | Van, unanimous decision, R5 5:00 |
| 24 Oct 2026 | UFC 333 | Bantamweight / undisputed | Petr Yan vs Merab Dvalishvili | Yan, unanimous decision, R5 5:00 |
| 24 Oct 2026 | UFC 333 | Featherweight / undisputed | Alexander Volkanovski vs Movsar Evloev | Volkanovski, TKO, R2 4:54 |
| 14 Nov 2026 | UFC 334 | Heavyweight / undisputed | Ciryl Gane vs Josh Hokit | Gane, unanimous decision, R5 5:00 |

The checked-in starter JSON includes 83 fight records, of which 12 are from 2026. The starter archive is **not** the complete historical UFC title-fight database. Run `npm run archive:refresh` to expand it, then `npm run archive:audit` to see its actual quality flags.

## Checked-in starter data quality report

`npm run archive:audit` was run against the checked-in JSON on 22 December 2026. It found no duplicate fight keys, invalid dates, unsupported divisions, duplicate champion slugs, or incorrect current-champion counts. The data is structurally valid but not complete:

- 83 fight records: 16 with detailed result fields marked verified and 67 partial / needing review.
- 61 records do not yet have a separate official UFC event/result URL.
- The starter data contains no title-fight rows for 1997–2000 or 2002. Other years are unevenly represented.
- 109 division-specific champion profile entries represent 99 distinct fighter names.
- 101 profile entries have no stored portrait URL; the eight existing starter image URLs are UFC-hosted imagery. No Wikimedia Commons local-portrait manifest has been generated yet.
- Height, reach, stance and date of birth are not yet filled in for the starter profiles. The biography text is present but should still be checked before formal publication.

After `npm run archive:refresh` and `npm run portraits:download`, rerun `npm run archive:audit` and `npm run portraits:credits`. Replace this static section with the new audit output when the archive has been refreshed. Do not claim complete coverage unless the report and source review support it.

## Current men's titleholders at the snapshot

The official UFC rankings page checked 22 December lists these eight titleholders:

- Heavyweight — Ciryl Gane
- Light Heavyweight — Carlos Ulberg
- Middleweight — Sean Strickland
- Welterweight — Islam Makhachev
- Lightweight — Justin Gaethje
- Featherweight — Alexander Volkanovski
- Bantamweight — Petr Yan
- Flyweight — Joshua Van

Sources: [UFC Rankings](https://www.ufc.com/rankings) and [UFC Athletes / Titleholders](https://www.ufc.com/athletes?redirect=no).

## December exclusion: BMF is not a divisional championship

UFC 335 took place on 12 December 2026. Its main event was the BMF championship, which is a symbolic title and not one of the eight men's divisional championships. Alex Pereira vs Sergei Pavlovich was a heavyweight bout but not a divisional title bout. Both are therefore excluded under the project's scope. UFC's own event preview identifies the BMF contest, and UFC's results recap says Diego Lopes claimed the BMF title. Sources: [UFC 335 results](https://www.ufc.com/news/ufc-335-oliveira-vs-lopes-results), [UFC 335 official weigh-in results](https://www.ufc.com/index.php/news/official-weigh-in-results-ufc-335-oliveira-vs-lopes).

## Data source links used for the 2026 records

- [UFC 324 results](https://www.ufc.com/news/ufc-324-results-gaethje-vs-pimblett-main-card-highlights-winners-interviews)
- [UFC 325 results](https://www.ufc.com/news/ufc-325-results-volkanovski-vs-lopes-2-main-card-highlights-winners-interviews)
- [UFC 327 results](https://www.ufc.com/news/ufc-327-results-prochazka-vs-ulberg-main-card-highlights-winners-interviews)
- [UFC 328 official scorecards](https://www.ufc.com/news/ufc-328-official-scorecards-chimaev-vs-strickland-judges)
- [UFC Freedom 250 results](https://www.ufc.com/news/ufc-freedom-250-results-highlights-interviews)
- [UFC 330 results](https://www.ufc.com/news/ufc-330-islam-makhachev-vs-ian-machado-garry-results)
- [UFC 331 results](https://www.ufc.com/news/cryptocom-ufc-331-van-vs-pantoja-2-results)
- [UFC 333 results](https://www.ufc.com/news/ufc-333-volkanovski-vs-evloev-results)
- [UFC 334 results](https://www.ufc.com/news/polymarket-ufc-334-gane-vs-hokit-results)

## Important distinction

The 2026 rows above are the checked-in curated starter records. Older records discovered from the lineage table and UFCStats importers remain `partial` or `needs-review` until the source data is merged and checked. Use `dataStatus`, `titleType`, `sourceUrl` and `officialSourceUrl` rather than assuming every row is complete.
