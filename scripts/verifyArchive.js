/*
 * Read-only integrity and completeness audit for the JSON archive.
 * Run: npm run archive:audit
 * It reports gaps rather than inventing or silently filling data.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DATA = path.join(ROOT, "data");
const championFile = path.join(DATA, "champions.json");
const fightFile = path.join(DATA, "fights.json");
const supplementFile = path.join(DATA, "supplemental-fights.json");
const manifestFile = path.join(ROOT, "public", "images", "fighters", "manifest.json");
const divisions = ["Heavyweight", "Light Heavyweight", "Middleweight", "Welterweight", "Lightweight", "Featherweight", "Bantamweight", "Flyweight"];
const normalize = (value) => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const keyFight = (fight) => [String(fight.date).slice(0, 10), fight.division, [normalize(fight.fighterA), normalize(fight.fighterB)].sort().join("|")].join("|");
const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

function audit() {
  const champions = readJson(championFile);
  const fights = readJson(fightFile);
  const supplements = readJson(supplementFile);
  let manifest = { portraits: {} };
  try { manifest = readJson(manifestFile); } catch { /* Portrait downloader has not been run yet. */ }

  const errors = [];
  const warnings = [];
  const fightDuplicates = new Map();
  fights.forEach((fight) => fightDuplicates.set(keyFight(fight), (fightDuplicates.get(keyFight(fight)) || 0) + 1));
  const duplicateFightKeys = [...fightDuplicates].filter(([, count]) => count > 1);
  if (duplicateFightKeys.length) errors.push(`${duplicateFightKeys.length} duplicate fight keys detected.`);

  const badFightDates = fights.filter((fight) => !/^\d{4}-\d{2}-\d{2}$/.test(String(fight.date)) || Number.isNaN(new Date(fight.date).getTime()));
  if (badFightDates.length) errors.push(`${badFightDates.length} fight records have invalid dates.`);
  const wrongDivisionFights = fights.filter((fight) => !divisions.includes(fight.division));
  if (wrongDivisionFights.length) errors.push(`${wrongDivisionFights.length} fight records fall outside the eight men's divisions.`);
  const titleTypeValues = ["undisputed", "interim", "vacant", "unclassified"];
  const invalidTitleTypes = fights.filter((fight) => !titleTypeValues.includes(fight.titleType));
  if (invalidTitleTypes.length) errors.push(`${invalidTitleTypes.length} fight records have an unsupported title type.`);

  const current = champions.filter((champion) => champion.current);
  const currentByDivision = new Map(divisions.map((division) => [division, current.filter((champion) => champion.division === division)]));
  for (const [division, entries] of currentByDivision) {
    if (entries.length !== 1) errors.push(`${division} has ${entries.length} current champion profiles; expected exactly one.`);
  }
  const wrongDivisionChampions = champions.filter((champion) => !divisions.includes(champion.division));
  if (wrongDivisionChampions.length) errors.push(`${wrongDivisionChampions.length} champion profiles use an unsupported division.`);

  const yearCounts = {};
  const divisionCounts = Object.fromEntries(divisions.map((division) => [division, 0]));
  const titleTypeCounts = Object.fromEntries(titleTypeValues.map((value) => [value, 0]));
  fights.forEach((fight) => {
    const year = String(fight.date).slice(0, 4);
    yearCounts[year] = (yearCounts[year] || 0) + 1;
    if (divisionCounts[fight.division] !== undefined) divisionCounts[fight.division] += 1;
    if (titleTypeCounts[fight.titleType] !== undefined) titleTypeCounts[fight.titleType] += 1;
  });

  const expectedYears = Array.from({ length: 2026 - 1997 + 1 }, (_, index) => String(1997 + index));
  const missingYears = expectedYears.filter((year) => !yearCounts[year]);
  if (missingYears.length) warnings.push(`No title-fight rows are currently recorded for these years: ${missingYears.join(", ")}.`);

  const uniqueNames = new Set(champions.map((champion) => normalize(champion.name)));
  const uniqueSlugs = new Set(champions.map((champion) => champion.slug));
  const duplicateChampionSlugs = champions.length - uniqueSlugs.size;
  if (duplicateChampionSlugs) errors.push(`${duplicateChampionSlugs} duplicate champion profile slugs detected.`);

  const missingPhotoProfiles = champions.filter((champion) => !champion.photoUrl).length;
  const missingPhysicalProfiles = champions.filter((champion) => !champion.height || !champion.reach || !champion.stance).length;
  const missingBirthDates = champions.filter((champion) => !champion.dateOfBirth).length;
  const genericBioProfiles = champions.filter((champion) => !champion.bio || /historical UFC champion profile|lineage table|add verified biography/i.test(champion.bio)).length;
  const missingProfileSources = champions.filter((champion) => !champion.sourceUrl && !champion.profileUrl).length;
  const partialFights = fights.filter((fight) => fight.dataStatus !== "verified").length;
  const unclassifiedFights = fights.filter((fight) => fight.titleType === "unclassified").length;
  const missingBoutDetails = fights.filter((fight) => !fight.method || /not yet verified|not imported/i.test(fight.method) || !fight.round || !fight.time).length;
  const missingFightSources = fights.filter((fight) => !fight.sourceUrl && !fight.officialSourceUrl).length;
  const fightsWithoutOfficialUfcLink = fights.filter((fight) => !fight.officialSourceUrl && !/^https?:\/\/(www\.)?ufc\.com\//i.test(fight.sourceUrl || "")).length;
  const portraits = manifest.portraits || {};
  const portraitEntries = Object.keys(portraits).length;
  const localPortraitsMissing = Object.values(portraits).filter((portrait) => !fs.existsSync(path.join(ROOT, "public", String(portrait.url || "").replace(/^\//, "")))).length;

  if (partialFights || unclassifiedFights || missingBoutDetails) warnings.push("Some title-fight details still need official-source review. See the counts below.");
  if (missingPhotoProfiles) warnings.push("Some champion profiles still need a downloaded, properly attributed portrait; browser image lookup is only a fallback.");
  if (genericBioProfiles || missingPhysicalProfiles || missingBirthDates) warnings.push("Some champion profiles still need verified biographical or physical information.");
  if (missingFightSources || fightsWithoutOfficialUfcLink) warnings.push("Some fight records still need stronger source links, preferably official UFC results plus UFCStats details.");
  if (localPortraitsMissing) warnings.push(`${localPortraitsMissing} portrait manifest entries point to files that are not present.`);

  const report = {
    snapshot: "2026-12-22",
    status: errors.length ? "FAILED — fix integrity errors" : warnings.length ? "VALID STRUCTURE — content still needs completion" : "VALID STRUCTURE",
    totals: {
      championProfileEntries: champions.length,
      distinctChampionNames: uniqueNames.size,
      titleFightRecords: fights.length,
      supplementalRecordsNotYetApplied: supplements.length,
      currentChampions: current.length,
      localPortraitManifestEntries: portraitEntries
    },
    fightQuality: {
      verifiedDetails: fights.length - partialFights,
      partialOrNeedsReview: partialFights,
      unclassifiedTitleTypes: unclassifiedFights,
      missingMethodRoundOrTime: missingBoutDetails,
      missingSourceLinks: missingFightSources,
      missingOfficialUfcLinks: fightsWithoutOfficialUfcLink,
      duplicateFightKeys: duplicateFightKeys.length
    },
    championQuality: {
      missingPortraitUrl: missingPhotoProfiles,
      missingHeightReachOrStance: missingPhysicalProfiles,
      missingDateOfBirth: missingBirthDates,
      genericOrMissingBio: genericBioProfiles,
      missingProfileReference: missingProfileSources,
      duplicateSlugs: duplicateChampionSlugs
    },
    titleFightsByYear: Object.fromEntries(Object.entries(yearCounts).sort(([a], [b]) => a.localeCompare(b))),
    missingYearsFrom1997To2026: missingYears,
    titleFightsByDivision: divisionCounts,
    titleFightsByType: titleTypeCounts,
    currentChampionsByDivision: Object.fromEntries([...currentByDivision].map(([division, entries]) => [division, entries.map((entry) => entry.name)])),
    errors,
    warnings
  };

  console.log("\nTHE TITLE ARCHIVE — DATA AUDIT (22 DEC 2026)\n");
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
  return report;
}

if (require.main === module) audit();
module.exports = { audit, keyFight, normalize };
