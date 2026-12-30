/*
 * Enrich / expand men's UFC title-fight records from UFCStats.
 * Fetches the event index, individual event cards and title-fight detail pages.
 * Resumable by event using data/ufcstats-import-progress.json.
 * Run: npm run archive:import:ufcstats
 */
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const cheerio = require("cheerio");

const DATA_DIR = path.join(__dirname, "..", "data");
const FIGHTS_FILE = path.join(DATA_DIR, "fights.json");
const PROGRESS_FILE = path.join(DATA_DIR, "ufcstats-import-progress.json");
const INDEX_URL = "http://ufcstats.com/statistics/events/completed?page=all";
const DIVISION_PATTERNS = [
  ["Light Heavyweight", /\blight\s+heavyweight\b/i],
  ["Heavyweight", /(?<!light\s)\bheavyweight\b/i],
  ["Middleweight", /\bmiddleweight\b/i], ["Welterweight", /\bwelterweight\b/i],
  ["Lightweight", /\blightweight\b/i], ["Featherweight", /\bfeatherweight\b/i],
  ["Bantamweight", /\bbantamweight\b/i], ["Flyweight", /\bflyweight\b/i]
];
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clean = (v) => String(v || "").replace(/\s+/g, " ").trim();
const slugify = (v) => String(v || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const keyFor = (f) => `${String(f.date).slice(0,10)}|${f.division}|${[slugify(f.fighterA), slugify(f.fighterB)].sort().join("|")}`;

async function fetchText(url, attempts = 4) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, { headers: { "User-Agent": "TheTitleArchive/1.0 (educational project)", "Accept": "text/html,*/*" } });
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
      return await response.text();
    } catch (error) {
      lastError = error;
      await delay(600 * attempt);
    }
  }
  throw lastError;
}
function absolute(url) { return new URL(url, "http://ufcstats.com").href; }
function parseDate(value) {
  const cleaned = clean(value);
  if (!cleaned) return "";

  // Keep date-only source values stable across time zones. Parsing a textual
  // date with new Date() can produce a local-midnight Date that becomes the
  // previous UTC calendar day when toISOString() is called (for example in
  // UTC+8). Parse the calendar fields directly instead.
  const formatParts = (year, month, day) => {
    const y = Number(year);
    const m = Number(month);
    const d = Number(day);
    if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return "";
    if (m < 1 || m > 12 || d < 1 || d > new Date(Date.UTC(y, m, 0)).getUTCDate()) return "";
    return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  };

  const iso = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\b|T)/);
  if (iso) return formatParts(iso[1], iso[2], iso[3]);

  const named = cleaned.match(/^([A-Z][a-z]{2,8})\.?\s+(\d{1,2}),?\s+(\d{4})$/i);
  if (named) {
    const monthNames = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
    const month = monthNames.indexOf(named[1].slice(0, 3).toLowerCase()) + 1;
    return formatParts(named[3], month, named[2]);
  }

  const parsed = new Date(cleaned);
  if (Number.isNaN(parsed.getTime())) return "";
  const hasExplicitZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(cleaned);
  return hasExplicitZone
    ? formatParts(parsed.getUTCFullYear(), parsed.getUTCMonth() + 1, parsed.getUTCDate())
    : formatParts(parsed.getFullYear(), parsed.getMonth() + 1, parsed.getDate());
}
function itemValue($, label) {
  const node = $(".b-fight-details__text-item").toArray().find((item) => {
    return new RegExp(`^${label}\\s*:`, "i").test(clean($(item).text()));
  });
  if (!node) return "";
  return clean($(node).text().replace(new RegExp(`^${label}\\s*:\\s*`, "i"), ""));
}
function parseMethod($) {
  return itemValue($, "Method") || "Result detail not yet verified";
}
function parseNumericValue(value) {
  const match = clean(value).match(/-?\d+/);
  return match ? Number(match[0]) : null;
}
function parseLandedAttempted(value) {
  const match = clean(value).match(/(\d+)\s+of\s+(\d+)/i);
  return match ? { landed: Number(match[1]), attempted: Number(match[2]) } : { landed: null, attempted: null };
}
function parseFightStatistics($) {
  const table = $("table:not(.js-fight-table)").first();
  const columns = table.find(".b-fight-details__table-body .b-fight-details__table-col").toArray();
  if (columns.length < 10) return [];
  const valuesAt = (index) => $(columns[index]).find("p").toArray().map((p) => clean($(p).text()));
  const pairs = {
    knockdowns: valuesAt(1),
    significantStrikes: valuesAt(2),
    totalStrikes: valuesAt(4),
    takedowns: valuesAt(5),
    submissionAttempts: valuesAt(7),
    passes: valuesAt(8),
    reversals: valuesAt(9)
  };
  return [0, 1].map((index) => ({
    knockdowns: parseNumericValue(pairs.knockdowns[index]),
    significantStrikes: parseLandedAttempted(pairs.significantStrikes[index]),
    totalStrikes: parseLandedAttempted(pairs.totalStrikes[index]),
    takedowns: parseLandedAttempted(pairs.takedowns[index]),
    submissionAttempts: parseNumericValue(pairs.submissionAttempts[index]),
    passes: parseNumericValue(pairs.passes[index]),
    reversals: parseNumericValue(pairs.reversals[index])
  }));
}

function extractTitleFightUrls($, eventUrl) {
  const rows = $(".b-fight-details__table-row").toArray();
  const rowTypes = rows.map((row) => clean($(row).find("i.b-fight-details__fight-title").first().text()));
  const markerFound = rowTypes.some(Boolean);
  const markedRows = rows.filter((row, index) => {
    const type = rowTypes[index];
    return /title/i.test(type) && !/women('|’)?s|\bBMF\b|symbolic title/i.test(type);
  });
  const urls = markedRows.map((row) => {
    const dataLink = $(row).attr("data-link") || $(row).find("[data-link]").first().attr("data-link");
    const href = $(row).find("a[href*='fight-details']").first().attr("href");
    return absolute(dataLink || href || "");
  }).filter((url) => /fight-details\//.test(url));
  if (markerFound) return { urls: [...new Set(urls)], markerFound: true, titleRowsFound: markedRows.length > 0 };

  // Some historical event pages expose the fight URL but omit the detail marker.
  // Fall back to all detail pages only when the page has no marker rows at all.
  const fallback = [...new Set($("a[href*='fight-details']").toArray().map((a) => absolute($(a).attr("href"))).filter((url) => /fight-details\//.test(url)))];
  return { urls: fallback, markerFound: false, titleRowsFound: fallback.length > 0 };
}

function parseEventMetadata($) {
  const eventInfo = $(".b-list__box-list-item").toArray().map((node) => clean($(node).text()));
  // UFCStats event pages list Name, Date and Location as separate items.
  // Do not assume the first list item is the date: it is normally the event name.
  const dateText = eventInfo.find((item) => /^Date\s*:/i.test(item)) || eventInfo.find((item) => /[A-Z][a-z]{2,8}\.?\s+\d{1,2},?\s+\d{4}/.test(item)) || "";
  const event = clean($(".b-content__title-highlight").first().text())
    || clean($(".b-content__title").first().text())
    || clean($("h2 a.b-link").first().text())
    || (eventInfo.find((item) => /^Name\s*:/i.test(item)) || "").replace(/^Name\s*:\s*/i, "");
  return { date: parseDate(dateText.replace(/^Date\s*:\s*/i, "")), event };
}

function parseFightPage(html, url, eventMetadata = {}) {
  const $ = cheerio.load(html);
  const fightType = clean($("i.b-fight-details__fight-title").first().text()) || clean($(".b-fight-details__fight-title").first().text());
  const headText = clean($(".b-fight-details__fight-head").text());
  const pageText = clean($("body").text());

  // UFCStats marks title contests in this dedicated fight-type element.
  // Do not use weight-class text alone: that would mistakenly import ordinary bouts.
  const hasTitleMarker = /\btitle\b/i.test(fightType) || /title bout|championship bout/i.test(headText);
  if (!hasTitleMarker) return null;
  const titleContext = `${fightType} ${headText}`;
  if (/women('|’)?s|\bwomen\b|female/i.test(titleContext)) return null;
  if (/\bBMF\b|symbolic title/i.test(titleContext)) return null;

  const divisionEntry = DIVISION_PATTERNS.find(([, pattern]) => pattern.test(fightType));
  if (!divisionEntry) return null;
  const division = divisionEntry[0];

  const people = $(".b-fight-details__persons .b-fight-details__person").toArray();
  const personData = people.slice(0, 2).map((node) => {
    const link = $(node).find("a.b-link_style_black, h3 a, .b-fight-details__person-link").first();
    return {
      name: clean(link.text()),
      url: link.attr("href") ? absolute(link.attr("href")) : "",
      status: clean($(node).find(".b-fight-details__person-status").text()).toUpperCase()
    };
  });
  if (personData.length < 2 || !personData[0].name || !personData[1].name) {
    const links = $("a.b-fight-details__person-link, a.b-link.b-link_style_black").toArray()
      .filter((a) => /fighter-details\//.test($(a).attr("href") || ""));
    const unique = [...new Map(links.map((a) => [$(a).attr("href"), a])).values()].slice(0, 2);
    personData.length = 0;
    unique.forEach((link) => personData.push({ name: clean($(link).text()), url: absolute($(link).attr("href")), status: "" }));
  }
  if (personData.length < 2 || !personData[0].name || !personData[1].name) return null;

  const [first, second] = personData;
  const fighterA = first.name;
  const fighterB = second.name;
  let winner = "";
  if (first.status === "W") winner = fighterA;
  else if (second.status === "W") winner = fighterB;
  const method = parseMethod($);
  const outcome = /\bdraw\b/i.test(method) || (first.status === "D" && second.status === "D")
    ? "draw"
    : /no contest|could not continue/i.test(method) || (first.status === "NC" && second.status === "NC")
      ? "no-contest"
      : winner ? "win" : "unknown";
  const event = eventMetadata.event || clean($("h2 a.b-link, .b-fight-details__fight-head a").first().text()) || "UFC event (verify name)";
  const date = eventMetadata.date || parseDate(itemValue($, "Date") || headText);
  if (!date) return null;
  const roundValue = itemValue($, "Round");
  const timeValue = itemValue($, "Time");
  // UFCStats confirms that a bout is a title contest, but its label does not
  // reliably distinguish undisputed, interim, and vacant status. The lineage
  // importer/manual source supplies that classification; do not guess here.
  const titleType = /interim/i.test(fightType) ? "interim" : /vacant/i.test(fightType) ? "vacant" : "unclassified";
  const result = winner
    ? `${winner} def. ${winner === fighterA ? fighterB : fighterA}`
    : outcome === "draw" ? `${fighterA} drew with ${fighterB}`
      : outcome === "no-contest" ? `${fighterA} vs. ${fighterB} — no contest`
        : `${fighterA} vs. ${fighterB}`;
  const fighterStats = parseFightStatistics($);
  return {
    date, division, fighterA, fighterB,
    statistics: fighterStats.length === 2 ? [
      { fighter: fighterA, ...fighterStats[0] },
      { fighter: fighterB, ...fighterStats[1] }
    ] : [],
    fighterAProfileUrl: first.url, fighterBProfileUrl: second.url,
    winner, outcome, event, method,
    round: /^\d+$/.test(roundValue) ? Number(roundValue) : null,
    time: /^\d{1,2}:\d{2}$/.test(timeValue) ? timeValue : "",
    titleType, sourceUrl: url, sourceLabel: "UFCStats fight-details page",
    sourceVerifiedAt: new Date().toISOString(),
    slug: `${date}-${slugify(fighterA)}-vs-${slugify(fighterB)}-${slugify(event)}`,
    result, dataStatus: titleType === "unclassified" ? "partial" : "verified", externalId: url.split("/").filter(Boolean).pop()
  };
}
function mergeRecords(existing, incoming) {
  const records = new Map(existing.map((record) => [keyFor(record), record]));
  let added = 0; let updated = 0;
  for (const record of incoming) {
    const key = keyFor(record); const old = records.get(key);
    if (!old) { records.set(key, record); added += 1; continue; }
    const merged = { ...old, ...record };
    // Preserve a precise manual interim/vacant classification if UFCStats only labels it a title bout.
    if (old.titleType && old.titleType !== "unclassified") merged.titleType = old.titleType;
    // Keep the official UFC event/result page as well as the statistical detail page.
    if (old.officialSourceUrl) merged.officialSourceUrl = old.officialSourceUrl;
    else if (/^https?:\/\/(www\.)?ufc\.com\//i.test(old.sourceUrl || "")) {
      merged.officialSourceUrl = old.sourceUrl;
      merged.officialSourceLabel = old.sourceLabel || "Official UFC event/result page";
    }
    if (old.note) merged.note = old.note;
    const hasKnownOutcome = (merged.outcome === "win" && Boolean(merged.winner)) || ["draw", "no-contest"].includes(merged.outcome);
    const hasDetailedResult = Boolean(merged.method && !/not yet verified|not imported/i.test(merged.method) && merged.round && merged.time && hasKnownOutcome);
    merged.dataStatus = hasDetailedResult && merged.titleType !== "unclassified" ? "verified" : "partial";
    records.set(key, merged); updated += 1;
  }
  return { records: [...records.values()].sort((a,b) => new Date(b.date) - new Date(a.date)), added, updated };
}

async function main() {
  let progress = { parserVersion: 3, completedEvents: [], fights: [] };
  if (fs.existsSync(PROGRESS_FILE)) {
    try {
      const previous = JSON.parse(fs.readFileSync(PROGRESS_FILE, "utf8"));
      if (previous.parserVersion === 3) progress = { ...progress, ...previous };
      else {
        // Earlier versions did not reliably recognise UFCStats' dedicated fight-type element.
        // Reprocess every event while preserving already discovered records; merging is idempotent.
        progress.fights = Array.isArray(previous.fights) ? previous.fights : [];
        console.log("Updating the importer and rechecking completed events with the corrected title-bout marker and classification handling.");
      }
    } catch { /* start a clean resumable file */ }
  }
  console.log("Loading completed UFC event index from UFCStats...");
  const indexHtml = await fetchText(INDEX_URL);
  const $index = cheerio.load(indexHtml);
  const eventUrls = [...new Set($index("a[href*='event-details']").toArray().map((a) => absolute($index(a).attr("href"))).filter((u) => /event-details\//.test(u)))];
  if (!eventUrls.length) throw new Error("No event pages were found. UFCStats may have changed its HTML or blocked the request. Existing archive files were not modified.");
  const complete = new Set(progress.completedEvents || []);
  console.log(`Found ${eventUrls.length} completed events; ${complete.size} already processed from a previous run.`);

  for (let i = 0; i < eventUrls.length; i += 1) {
    const eventUrl = eventUrls[i];
    if (complete.has(eventUrl)) continue;
    try {
      const html = await fetchText(eventUrl);
      const $ = cheerio.load(html);
      const selection = extractTitleFightUrls($, eventUrl);
      const eventMetadata = parseEventMetadata($);
      const fightUrls = selection.urls;
      if (!selection.markerFound) console.warn("Title markers were absent from this event page; checking its fight detail links as a compatibility fallback.");
      let allFightPagesFetched = true;
      if (selection.titleRowsFound && fightUrls.length === 0) {
        allFightPagesFetched = false;
        console.warn("A title-bout row was detected but no fight-detail URL was extracted; this event will retry next run.");
      }
      for (const fightUrl of fightUrls) {
        try {
          const fight = parseFightPage(await fetchText(fightUrl), fightUrl, eventMetadata);
          if (fight) progress.fights.push(fight);
        } catch (error) { allFightPagesFetched = false; console.warn(`Skipped one fight page; this event will retry next run: ${error.message}`); }
        await delay(220);
      }
      if (allFightPagesFetched && (selection.markerFound || fightUrls.length > 0) && (!selection.titleRowsFound || fightUrls.length > 0)) complete.add(eventUrl);
      progress.completedEvents = [...complete];
      progress.fights = [...new Map(progress.fights.map((f) => [keyFor(f), f])).values()];
      fs.writeFileSync(PROGRESS_FILE, `${JSON.stringify(progress, null, 2)}\n`);
      console.log(`[${i + 1}/${eventUrls.length}] Event checked; title bouts discovered so far: ${progress.fights.length}`);
    } catch (error) {
      console.warn(`Event skipped (will retry next run): ${eventUrl} — ${error.message}`);
    }
    await delay(280);
  }

  const existing = JSON.parse(fs.readFileSync(FIGHTS_FILE, "utf8"));
  const merged = mergeRecords(existing, progress.fights || []);
  fs.writeFileSync(FIGHTS_FILE, `${JSON.stringify(merged.records, null, 2)}\n`);
  console.log(`UFCStats import complete. Added ${merged.added}; updated ${merged.updated}; total archive records ${merged.records.length}.`);
  console.log(`Resumable progress saved in ${path.basename(PROGRESS_FILE)}. You can run this command again to retry skipped events.`);
}
if (require.main === module) main().catch((error) => { console.error(`UFCStats import failed: ${error.message}`); process.exitCode = 1; });
module.exports = { parseFightPage, parseDate, itemValue, parseMethod, mergeRecords, keyFor, extractTitleFightUrls, parseEventMetadata, parseFightStatistics, parseLandedAttempted };
