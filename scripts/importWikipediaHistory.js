/* Discover men's divisional title wins and defences from the Wikipedia lineage tables.
 * This is a secondary discovery source. New bouts remain partial until a detailed
 * official result source verifies method, round, time and scorecards.
 * Run: npm run archive:import:wiki
 */
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const cheerio = require("cheerio");
const DATA = path.join(__dirname, "..", "data");
const FIGHTS = path.join(DATA, "fights.json");
const CHAMPIONS = path.join(DATA, "champions.json");
const SOURCE = "https://en.wikipedia.org/wiki/List_of_UFC_champions";
const DIVISIONS = ["Light Heavyweight", "Heavyweight", "Middleweight", "Welterweight", "Lightweight", "Featherweight", "Bantamweight", "Flyweight"];
const CURRENT = { Heavyweight: "Ciryl Gane", "Light Heavyweight": "Carlos Ulberg", Middleweight: "Sean Strickland", Welterweight: "Islam Makhachev", Lightweight: "Justin Gaethje", Featherweight: "Alexander Volkanovski", Bantamweight: "Petr Yan", Flyweight: "Joshua Van" };
const DEFENSES = { Heavyweight: 1, "Light Heavyweight": 0, Middleweight: 0, Welterweight: 1, Lightweight: 0, Featherweight: 2, Bantamweight: 1, Flyweight: 2 };

const clean = (v) => String(v || "").replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
const slugify = (v) => String(v || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const parseDate = (v) => {
  const m = clean(v).match(/([A-Z][a-z]{2,8}\s+\d{1,2},\s*\d{4})/);
  if (!m) return null;
  const d = new Date(`${m[1]} UTC`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
};
const durationDaysFromText = (value) => {
  const match = clean(value).match(/([0-9][0-9,]*)\+?\s*days?\b/i);
  return match ? Number(match[1].replace(/,/g, "")) : null;
};
const dateAfterDays = (date, days) => {
  if (!date || !Number.isFinite(days)) return null;
  const result = new Date(`${String(date).slice(0, 10)}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
};
const titleType = (v) => /for\s+(?:the\s+)?interim\s+title/i.test(v) ? "interim" : /for\s+(?:the\s+)?vacant\s+title/i.test(v) ? "vacant" : "undisputed";
const pairKey = (a, b) => [slugify(a), slugify(b)].sort().join("|");
const fightKey = (f) => `${String(f.date).slice(0, 10)}|${f.division}|${pairKey(f.fighterA, f.fighterB)}`;
const championKey = (c) => `${slugify(c.name)}-${slugify(c.division)}`;

function getDivision($, table) {
  const section = $(table).closest("section");
  let heading = clean(section.find("h3").first().text());
  if (!heading) {
    let node = $(table);
    for (let depth = 0; depth < 8 && node.length && !heading; depth += 1, node = node.parent()) {
      for (const sibling of node.prevAll().toArray()) {
        const text = $(sibling).is("h2,h3") ? $(sibling).text() : $(sibling).find("h2,h3").first().text();
        if (text) { heading = clean(text); break; }
      }
    }
  }
  return DIVISIONS.find((d) => heading.toLowerCase().includes(`${d.toLowerCase()} championship`)) || null;
}
function peopleLinks($, node) {
  return $(node).find("a").toArray().map((a) => clean($(a).text())).filter((t) => t && !/^\d+$/.test(t) && !/\bUFC\b|Fight Night|The Ultimate Fighter|TUF|interim champion|undisputed champion|vacant title/i.test(t));
}
function getEvent($, node) {
  const a = $(node).find("a").toArray().find((link) => /\bUFC\b|Fight Night|The Ultimate Fighter|TUF/i.test(clean($(link).text())));
  return a ? clean($(a).text()) : clean($(node).text()).split("\n")[0];
}
function buildFight({ date, division, a, b, winner, outcome = "win", event, type, note }) {
  if (!date || !division || !a || !b || a === b) return null;
  const loser = winner === a ? b : a;
  const result = outcome === "draw" ? `${a} drew with ${b}` : outcome === "no-contest" ? `${a} vs. ${b} — no contest` : `${winner || a} def. ${loser}`;
  return { date, division, fighterA: a, fighterB: b, winner: winner || "", outcome, event: event || "UFC event (verify name)", method: "Result detail not imported yet", round: null, time: "", titleType: type || "unclassified", note: note || "Imported from a secondary championship-history table. Verify detailed result from an official source.", sourceUrl: SOURCE, sourceLabel: "Wikipedia men's UFC championship history table — secondary discovery source", slug: `${date}-${slugify(a)}-vs-${slugify(b)}-${slugify(event || "ufc-event")}`, result, dataStatus: "partial" };
}
function buildChampion({ name, division, date, type, defenses, durationDays }) {
  const reignType = type === "vacant" ? "undisputed" : type;
  return {
    slug: `${slugify(name)}-${slugify(division)}`, name, nickname: "", division,
    country: "Not yet verified", titleWonDate: date, current: false,
    titleDefenses: defenses, reignCount: 1, interimReigns: reignType === "interim" ? 1 : 0,
    reigns: [{
      number: 1, startDate: date,
      endDate: reignType === "interim" ? null : dateAfterDays(date, durationDays),
      type: reignType, wonFromVacant: type === "vacant",
      status: "ended", defenses, durationDays,
      event: "", note: "Reign start discovered from championship history. End date is calculated from the published reign duration when available."
    }],
    photoUrl: "", photoCredit: "",
    profileUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(name.replace(/ /g, "_"))}`,
    bio: "Historical UFC champion profile discovered from the division lineage table. Add verified biography and physical details before publication.",
    highlight: "", sourceLabel: "Wikipedia men's UFC championship history table — secondary discovery source", sourceUrl: SOURCE
  };
}
function parseHistory(html) {
  const $ = cheerio.load(html);
  const fights = [];
  const profiles = new Map();
  const promotions = [];
  const seen = new Set();
  $("table.wikitable").each((_, table) => {
    const division = getDivision($, table);
    if (!division) return;
    $(table).find("tr").each((__, row) => {
      const cells = $(row).children("td");
      if (cells.length < 4) return;
      const nameCell = cells.eq(1);
      const nameText = clean(nameCell.text());
      const links = peopleLinks($, nameCell);
      const champion = links[0] || "";
      const date = parseDate(cells.eq(3).text());
      if (!champion || !date) return;
      if (/promoted to undisputed champion/i.test(nameText)) promotions.push({ name: champion, division, date });

      const type = titleType(clean($(row).text()));
      const defenseCell = cells.eq(5);
      const defenses = defenseCell.find("li").length;
      const durationDays = durationDaysFromText(cells.eq(4).text());
      const isPromotion = /promoted to undisputed champion/i.test(nameText);

      // Every dated lineage row can help create/update a champion profile, including
      // historical records whose row text is not formatted as "Champion def. Opponent".
      // A separate fight is created only when the row actually names both participants.
      if (!isPromotion) {
        const candidate = buildChampion({ name: champion, division, date, type, defenses, durationDays });
        const key = championKey(candidate);
        const current = profiles.get(key);
        if (!current) profiles.set(key, candidate);
        else if (!current.reigns.some((r) => String(r.startDate).slice(0, 10) === date)) {
          current.reigns.push({ ...candidate.reigns[0], number: current.reigns.length + 1 });
          current.reignCount = current.reigns.length;
          current.interimReigns = current.reigns.filter((r) => r.type === "interim").length;
          current.titleDefenses = Math.max(Number(current.titleDefenses) || 0, defenses);
          if (new Date(date) < new Date(current.titleWonDate)) current.titleWonDate = date;
        }
      }

      if (/\bdef\./i.test(nameText) && !isPromotion) {
        const opponent = links[1] || "";
        const record = buildFight({ date, division, a: champion, b: opponent, winner: champion, event: getEvent($, cells.eq(2)), type, note: "Champion's title-winning bout imported from the championship-history table. Method, round, time and scorecards require detailed verification." });
        if (record && !seen.has(fightKey(record))) { seen.add(fightKey(record)); fights.push(record); }
      }

      // Include title defences and explicitly listed draws / no-contests.
      defenseCell.find("li").each((___, item) => {
        const label = clean($(item).text());
        if (!/\bdef\.|\bdrew with\b|\bno contest\b|\bNC\.?\b/i.test(label)) return;
        const opponent = peopleLinks($, item)[0] || "";
        const defenseDate = parseDate(label);
        if (!opponent || !defenseDate) return;
        const draw = /drew with/i.test(label);
        const nc = /no contest|\bNC\.?\b/i.test(label);
        const record = buildFight({ date: defenseDate, division, a: champion, b: opponent, winner: draw || nc ? "" : champion, outcome: draw ? "draw" : nc ? "no-contest" : "win", event: getEvent($, item), type: titleType(nameText), note: `Title defence listed under ${champion}'s reign. Verify detailed result from an official source.` });
        if (record && !seen.has(fightKey(record))) { seen.add(fightKey(record)); fights.push(record); }
      });
    });
  });
  return { fights, champions: [...profiles.values()], promotions };
}

function mergeFights(existing, incoming) {
  const map = new Map(existing.map((f) => [fightKey(f), { ...f }]));
  let added = 0; let matched = 0;
  for (const incomingFight of incoming) {
    const key = fightKey(incomingFight); const old = map.get(key);
    if (!old) { map.set(key, incomingFight); added += 1; continue; }
    const merged = { ...incomingFight, ...old };
    for (const field of ["method", "round", "time", "winner", "event", "sourceUrl", "sourceLabel", "dataStatus", "note", "scorecards"]) {
      if (old[field] === undefined || old[field] === null || old[field] === "" || old[field] === "Result detail not imported yet") merged[field] = incomingFight[field];
    }
    // A generic UFCStats title marker is intentionally unclassified. When the
    // lineage table later identifies the bout as interim/vacant/undisputed,
    // upgrade that placeholder instead of preserving it forever.
    if (!old.titleType || old.titleType === "unclassified") {
      if (incomingFight.titleType && incomingFight.titleType !== "unclassified") merged.titleType = incomingFight.titleType;
    } else {
      merged.titleType = old.titleType;
    }
    if (old.dataStatus === "verified") merged.dataStatus = "verified";
    map.set(key, merged); matched += 1;
  }
  return { records: [...map.values()].sort((a, b) => new Date(b.date) - new Date(a.date)), added, matched };
}
function mergeChampions(existing, incoming, promotions) {
  const map = new Map(existing.map((c) => [c.slug, { ...c }]));
  let added = 0; let matched = 0;
  for (const inc of incoming) {
    const old = map.get(inc.slug);
    if (!old) { map.set(inc.slug, inc); added += 1; continue; }
    const merged = { ...inc, ...old };
    const reigns = [...(old.reigns || [])].map((reign) => ({ ...reign }));
    for (const incomingReign of inc.reigns || []) {
      const existingReign = reigns.find((reign) => String(reign.startDate).slice(0, 10) === String(incomingReign.startDate).slice(0, 10));
      if (!existingReign) reigns.push({ ...incomingReign });
      else {
        if (!existingReign.endDate && incomingReign.endDate) existingReign.endDate = incomingReign.endDate;
        if ((existingReign.defenses === null || existingReign.defenses === undefined) && incomingReign.defenses !== null) existingReign.defenses = incomingReign.defenses;
        if (!existingReign.durationDays && incomingReign.durationDays) existingReign.durationDays = incomingReign.durationDays;
        if (incomingReign.wonFromVacant) existingReign.wonFromVacant = true;
        if (existingReign.type === "vacant") existingReign.type = "undisputed";
      }
    }
    merged.reigns = reigns.sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
    merged.reignCount = merged.reigns.length;
    merged.interimReigns = merged.reigns.filter((r) => r.type === "interim").length;
    if (!old.country || old.country === "Not yet verified") merged.country = inc.country;
    if (!old.profileUrl) merged.profileUrl = inc.profileUrl;
    if (!old.sourceUrl) merged.sourceUrl = inc.sourceUrl;
    if (!old.sourceLabel) merged.sourceLabel = inc.sourceLabel;
    const importedDefenseTotal = merged.reigns.reduce((total, reign) => total + (Number.isFinite(Number(reign.defenses)) ? Number(reign.defenses) : 0), 0);
    if (inc.titleDefenses !== null && inc.titleDefenses !== undefined) {
      merged.titleDefenses = Math.max(Number(old.titleDefenses) || 0, importedDefenseTotal, Number(inc.titleDefenses) || 0);
    }
    if (!old.bio || /part of the documented|historical UFC champion profile|lineage table/i.test(old.bio)) merged.bio = inc.bio || old.bio;
    if (!old.current && merged.reigns.length) merged.titleWonDate = String(merged.reigns[0].startDate).slice(0, 10);
    map.set(inc.slug, merged); matched += 1;
  }
  for (const promotion of promotions) {
    const profile = map.get(`${slugify(promotion.name)}-${slugify(promotion.division)}`);
    if (!profile) continue;
    profile.undisputedSince = promotion.date;
    const interimReign = [...(profile.reigns || [])]
      .filter((reign) => reign.type === "interim" && new Date(reign.startDate) <= new Date(promotion.date))
      .sort((a, b) => new Date(b.startDate) - new Date(a.startDate))[0];
    if (interimReign && !interimReign.endDate) {
      interimReign.endDate = promotion.date;
      interimReign.status = "ended";
    }
    const exists = (profile.reigns || []).some((reign) =>
      String(reign.startDate).slice(0, 10) === promotion.date && reign.type === "undisputed"
    );
    if (!exists) {
      profile.reigns = profile.reigns || [];
      profile.reigns.push({
        number: profile.reigns.length + 1,
        startDate: promotion.date,
        endDate: null,
        type: "undisputed",
        wonFromVacant: false,
        status: "unknown",
        defenses: null,
        event: "Promotion to undisputed champion",
        note: "Promoted from interim to undisputed champion. This is a title-status transition, not a separate fight result."
      });
    }
  }
  for (const profile of map.values()) {
    profile.reigns = (profile.reigns || []).sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
    profile.reigns.forEach((reign, index) => {
      reign.number = index + 1;
      const nextReign = profile.reigns[index + 1];
      if (nextReign && !reign.endDate) reign.endDate = nextReign.startDate;
      if (nextReign) reign.status = "ended";
      if (reign.endDate && !reign.durationDays) {
        const elapsed = Math.round((new Date(reign.endDate) - new Date(reign.startDate)) / 86400000);
        if (Number.isFinite(elapsed) && elapsed >= 0) reign.durationDays = elapsed;
      }
      if (reign.type === "interim" && profile.undisputedSince && new Date(profile.undisputedSince) > new Date(reign.startDate) && !reign.endDate) {
        reign.endDate = profile.undisputedSince;
        reign.status = "ended";
      }
    });
    profile.reignCount = profile.reigns.length;
    profile.interimReigns = profile.reigns.filter((reign) => reign.type === "interim").length;
  }
  for (const profile of map.values()) profile.current = false;
  for (const [division, name] of Object.entries(CURRENT)) {
    const profile = map.get(`${slugify(name)}-${slugify(division)}`);
    if (!profile) {
      console.warn(`Current champion profile was not found in the parsed history: ${name} (${division}).`);
      continue;
    }
    profile.current = true;
    profile.titleDefenses = DEFENSES[division];
    const undisputedDates = (profile.reigns || [])
      .filter((reign) => reign.type === "undisputed")
      .map((reign) => String(reign.startDate).slice(0, 10));
    const currentStart = undisputedDates.sort().slice(-1)[0] || String(profile.titleWonDate).slice(0, 10);
    profile.titleWonDate = currentStart;
    (profile.reigns || []).forEach((reign) => {
      const isCurrent = String(reign.startDate).slice(0, 10) === currentStart;
      if (isCurrent) {
        reign.status = "current";
        reign.endDate = null;
        reign.defenses = DEFENSES[division];
      } else if (new Date(reign.startDate) < new Date(currentStart)) {
        reign.status = "ended";
        if (!reign.endDate) reign.endDate = currentStart;
      }
    });
  }
  return { records: [...map.values()].sort((a, b) => a.division.localeCompare(b.division) || a.name.localeCompare(b.name)), added, matched };
}



async function main() {
  const response = await fetch(SOURCE, { headers: { "User-Agent": "TheTitleArchive/1.0 (educational history project)", Accept: "text/html" } });
  if (!response.ok) throw new Error(`Wikipedia returned HTTP ${response.status}`);
  const parsed = parseHistory(await response.text());
  if (!parsed.fights.length && !parsed.champions.length) throw new Error("No men's title tables parsed; existing JSON files were not changed.");
  const fights = JSON.parse(fs.readFileSync(FIGHTS, "utf8"));
  const champions = JSON.parse(fs.readFileSync(CHAMPIONS, "utf8"));
  const fightMerge = mergeFights(fights, parsed.fights);
  const championMerge = mergeChampions(champions, parsed.champions, parsed.promotions);
  fs.writeFileSync(FIGHTS, `${JSON.stringify(fightMerge.records, null, 2)}\n`);
  fs.writeFileSync(CHAMPIONS, `${JSON.stringify(championMerge.records, null, 2)}\n`);
  console.log(`Men's title history discovery complete: ${parsed.fights.length} bouts found, ${fightMerge.added} new, ${fightMerge.matched} matched; ${fightMerge.records.length} total.`);
  console.log(`Champion profiles: ${championMerge.records.length} total (${championMerge.added} new, ${championMerge.matched} matched). Promotions are stored separately from bouts.`);
  console.log("New records are partial until verified with official result pages or UFCStats.");
}
if (require.main === module) main().catch((error) => { console.error(`History import failed: ${error.message}`); process.exitCode = 1; });
module.exports = { parseHistory, parseDate, titleType, mergeFights, mergeChampions, fightKey, CURRENT, durationDaysFromText, dateAfterDays };
