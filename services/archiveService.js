const mongoose = require("mongoose");
const Champion = require("../models/Champion");
const Fight = require("../models/Fight");
const championSeed = require("../data/champions.json");
const fightSeed = require("../data/fights.json");

const divisions = [
  { name: "Heavyweight", slug: "heavyweight", limit: "265 lb / 120.2 kg", short: "HW" },
  { name: "Light Heavyweight", slug: "light-heavyweight", limit: "205 lb / 93 kg", short: "LHW" },
  { name: "Middleweight", slug: "middleweight", limit: "185 lb / 83.9 kg", short: "MW" },
  { name: "Welterweight", slug: "welterweight", limit: "170 lb / 77.1 kg", short: "WW" },
  { name: "Lightweight", slug: "lightweight", limit: "155 lb / 70.3 kg", short: "LW" },
  { name: "Featherweight", slug: "featherweight", limit: "145 lb / 65.8 kg", short: "FW" },
  { name: "Bantamweight", slug: "bantamweight", limit: "135 lb / 61.2 kg", short: "BW" },
  { name: "Flyweight", slug: "flyweight", limit: "125 lb / 56.7 kg", short: "FLW" }
];

const databaseIsReady = () => mongoose.connection.readyState === 1;
const textIncludes = (value, query) => String(value || "").toLowerCase().includes(String(query || "").toLowerCase());
const normalizeName = (value) => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

async function mergeRecords(Model, seed) {
  if (!databaseIsReady()) return seed.map((record) => ({ ...record }));
  const databaseRecords = await Model.find({}).lean();
  const bySlug = new Map(seed.map((record) => [record.slug, { ...record }]));
  // MongoDB edits take precedence over the checked-in seed; soft-deleted records stay hidden.
  databaseRecords.forEach((record) => bySlug.set(record.slug, { ...(bySlug.get(record.slug) || {}), ...record }));
  return [...bySlug.values()].filter((record) => !record.archived);
}

async function getChampions(filters = {}) {
  const records = await mergeRecords(Champion, championSeed);
  return records
    .filter((item) => !filters.division || item.division === filters.division)
    .filter((item) => filters.current === undefined || item.current === filters.current)
    .filter((item) => !filters.q || [item.name, item.nickname, item.country, item.division].some((value) => textIncludes(value, filters.q)))
    .sort((a, b) => Number(Boolean(b.current)) - Number(Boolean(a.current)) || new Date(b.titleWonDate) - new Date(a.titleWonDate) || a.name.localeCompare(b.name));
}

async function getChampionBySlug(slug) {
  const records = await getChampions();
  return records.find((record) => record.slug === slug) || null;
}

async function getFights(filters = {}) {
  const records = await mergeRecords(Fight, fightSeed);
  return records
    .filter((item) => !filters.division || item.division === filters.division)
    .filter((item) => !filters.titleType || item.titleType === filters.titleType)
    .filter((item) => !filters.year || String(item.date).startsWith(String(filters.year)))
    .filter((item) => !filters.status || item.dataStatus === filters.status)
    .filter((item) => !filters.q || [item.fighterA, item.fighterB, item.winner, item.event, item.division].some((value) => textIncludes(value, filters.q)))
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}

async function getFightBySlug(slug) {
  const fights = await getFights();
  return fights.find((fight) => fight.slug === slug) || null;
}

async function getDivisionData() {
  const [champions, fights] = await Promise.all([getChampions(), getFights()]);
  return divisions.map((division) => {
    const current = champions.find((item) => item.division === division.name && item.current);
    return {
      ...division,
      currentChampion: current || null,
      championCount: champions.filter((item) => item.division === division.name).length,
      fightCount: fights.filter((item) => item.division === division.name).length
    };
  });
}

function getFightRecord(name, fights) {
  const target = normalizeName(name);
  const relevant = fights.filter((fight) => normalizeName(fight.fighterA) === target || normalizeName(fight.fighterB) === target);
  return {
    titleBouts: relevant.length,
    wins: relevant.filter((fight) => normalizeName(fight.winner) === target && fight.outcome !== "draw" && fight.outcome !== "no-contest").length,
    losses: relevant.filter((fight) => fight.winner && normalizeName(fight.winner) !== target && fight.outcome !== "draw" && fight.outcome !== "no-contest").length,
    draws: relevant.filter((fight) => fight.outcome === "draw").length,
    noContests: relevant.filter((fight) => fight.outcome === "no-contest").length
  };
}

async function getStatistics() {
  const [champions, fights, divisionData] = await Promise.all([getChampions(), getFights(), getDivisionData()]);
  const fighters = new Map();
  fights.forEach((fight) => {
    [fight.fighterA, fight.fighterB].forEach((name) => {
      if (!name) return;
      const key = normalizeName(name);
      if (!fighters.has(key)) fighters.set(key, { name, wins: 0, losses: 0, draws: 0, noContests: 0, titleBouts: 0 });
      const record = fighters.get(key);
      record.titleBouts += 1;
      if (fight.outcome === "draw") record.draws += 1;
      else if (fight.outcome === "no-contest") record.noContests += 1;
      else if (normalizeName(fight.winner) === key) record.wins += 1;
      else if (fight.winner) record.losses += 1;
    });
  });
  const topTitleFightWinners = [...fighters.values()].sort((a, b) => b.wins - a.wins || b.titleBouts - a.titleBouts).slice(0, 10);
  const years = [...new Set(fights.map((fight) => new Date(fight.date).getFullYear()))].sort((a, b) => a - b);
  return {
    championCount: champions.length,
    fightCount: fights.length,
    divisionCount: divisions.length,
    currentChampionCount: champions.filter((champion) => champion.current).length,
    interimBoutCount: fights.filter((fight) => fight.titleType === "interim").length,
    vacantBoutCount: fights.filter((fight) => fight.titleType === "vacant").length,
    partialFightCount: fights.filter((fight) => fight.dataStatus !== "verified").length,
    divisionData,
    topTitleFightWinners,
    yearRange: years.length ? `${years[0]}–${years[years.length - 1]}` : "1997–present",
    verifiedFightCount: fights.filter((fight) => fight.dataStatus === "verified").length,
    needsReviewCount: fights.filter((fight) => fight.dataStatus !== "verified").length,
    yearCoverage: years.length,
    archiveSnapshot: "22 December 2026",
    years
  };
}

async function getChampionComparison(slugA, slugB) {
  const [champions, fights] = await Promise.all([getChampions(), getFights()]);
  const a = champions.find((item) => item.slug === slugA);
  const b = champions.find((item) => item.slug === slugB);
  if (!a || !b) return null;
  const summarize = (champion) => ({
    ...champion,
    fightRecord: getFightRecord(champion.name, fights.filter((fight) => fight.division === champion.division)),
    careerTitleFightWinsAcrossDivisions: getFightRecord(champion.name, fights).wins,
    divisionReigns: champion.reigns || []
  });
  return { a: summarize(a), b: summarize(b) };
}

module.exports = {
  divisions,
  getChampions,
  getChampionBySlug,
  getFights,
  getFightBySlug,
  getDivisionData,
  getStatistics,
  getChampionComparison,
  getFightRecord
};
