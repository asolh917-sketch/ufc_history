/*
 * Enrich champion profiles from UFCStats fighter pages (physical data / record)
 * and Wikipedia's article summary API (short biography / reference link).
 * This does not download or re-license portraits; portraits:download handles that.
 * Usage: npm run profiles:refresh
 */
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const cheerio = require("cheerio");

const DATA = path.join(__dirname, "..", "data");
const CHAMPIONS_FILE = path.join(DATA, "champions.json");
const FIGHTS_FILE = path.join(DATA, "fights.json");
const PROGRESS_FILE = path.join(DATA, "fighter-profile-import-progress.json");
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clean = (value) => String(value || "").replace(/\s+/g, " ").trim();
const normalize = (value) => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const DEMONYM_TO_COUNTRY = {
  american: "United States", australian: "Australia", brazilian: "Brazil", british: "United Kingdom",
  canadian: "Canada", chinese: "China", cuban: "Cuba", danish: "Denmark", dutch: "Netherlands",
  english: "United Kingdom", french: "France", georgian: "Georgia", german: "Germany", irish: "Ireland",
  jamaican: "Jamaica", japanese: "Japan", kazakh: "Kazakhstan", korean: "South Korea", mexican: "Mexico",
  nigerian: "Nigeria", newzealander: "New Zealand", norwegian: "Norway", polish: "Poland", russian: "Russia",
  scottish: "United Kingdom", serbian: "Serbia", spanish: "Spain", swedish: "Sweden", thai: "Thailand",
  ukrainian: "Ukraine", welsh: "United Kingdom", belarusian: "Belarus", cameroonian: "Cameroon",
  dagestani: "Russia", kyrgyzstani: "Kyrgyzstan", tajik: "Tajikistan", uzbek: "Uzbekistan"
};
function countryFromDescription(description) {
  const first = normalize(description).split(" ")[0];
  return DEMONYM_TO_COUNTRY[first] || "";
}

async function fetchText(url) {
  const response = await fetch(url, { headers: { "User-Agent": "TheTitleArchive/1.0 (educational history project)", Accept: "text/html,application/json" } });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
  return response.text();
}
function lineValue(text, label) {
  const lines = String(text || "").split(/\n+/).map(clean).filter(Boolean);
  const row = lines.find((line) => new RegExp(`^${label}\\s*:`, "i").test(line));
  return row ? clean(row.replace(new RegExp(`^${label}\\s*:\\s*`, "i"), "")) : "";
}
function parseUfcStatsProfile(html) {
  const $ = cheerio.load(html);
  const text = $("body").text().replace(/\r/g, "");
  const rows = $(".b-list__box-list-item").toArray().map((node) => clean($(node).text()));
  const field = (label) => {
    const pattern = new RegExp(`^${label}\\s*:\\s*(.*)$`, "i");
    const row = rows.find((value) => pattern.test(value));
    if (row) return clean(row.match(pattern)?.[1]);
    return lineValue(text, label);
  };
  const result = {
    ufcRecord: "",
    dateOfBirth: field("DOB"),
    height: field("Height"),
    reach: field("Reach"),
    stance: field("STANCE") || field("Stance"),
    dob: field("DOB")
  };
  const record = text.match(/Record\s*:\s*([0-9]+\s*[-–]\s*[0-9]+\s*[-–]\s*[0-9]+)/i);
  if (record) result.ufcRecord = clean(record[1].replace(/\s+/g, ""));
  return result;
}
async function wikipediaSummary(name, profileUrl) {
  const title = profileUrl && /wikipedia\.org\/wiki\//i.test(profileUrl)
    ? decodeURIComponent(profileUrl.split("/wiki/").pop()).replace(/_/g, " ")
    : name.replace(/ /g, "_");
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
  const response = await fetch(url, { headers: { "User-Agent": "TheTitleArchive/1.0 (educational history project)", Accept: "application/json" } });
  if (!response.ok) throw new Error(`Wikipedia summary returned HTTP ${response.status}`);
  const data = await response.json();
  return {
    extract: clean(data.extract).slice(0, 900),
    pageUrl: data.content_urls?.desktop?.page || data.content_urls?.mobile?.page || profileUrl || "",
    description: clean(data.description)
  };
}

async function main() {
  const champions = JSON.parse(fs.readFileSync(CHAMPIONS_FILE, "utf8"));
  const fights = JSON.parse(fs.readFileSync(FIGHTS_FILE, "utf8"));
  const urlsByName = new Map();
  for (const fight of fights) {
    if (fight.fighterA && fight.fighterAProfileUrl) urlsByName.set(normalize(fight.fighterA), fight.fighterAProfileUrl);
    if (fight.fighterB && fight.fighterBProfileUrl) urlsByName.set(normalize(fight.fighterB), fight.fighterBProfileUrl);
  }
  const unique = new Map();
  for (const champion of champions) {
    const key = normalize(champion.name);
    if (!unique.has(key)) unique.set(key, champion.name);
  }
  let progress = {};
  try { progress = JSON.parse(fs.readFileSync(PROGRESS_FILE, "utf8")); } catch { /* fresh run */ }
  let statsUpdated = 0; let biosUpdated = 0; let skipped = 0;

  for (const [nameKey, name] of unique) {
    const matches = champions.filter((champion) => normalize(champion.name) === nameKey);
    const statsUrl = urlsByName.get(nameKey) || matches.find((c) => c.ufcStatsUrl)?.ufcStatsUrl || "";

    if (statsUrl && !progress[`stats:${nameKey}`]) {
      try {
        const stats = parseUfcStatsProfile(await fetchText(statsUrl));
        for (const champion of matches) {
          for (const field of ["ufcRecord", "dateOfBirth", "height", "reach", "stance"]) {
            if (stats[field] && !champion[field]) champion[field] = stats[field];
          }
          champion.ufcStatsUrl = statsUrl;
        }
        if (stats.ufcRecord || stats.dateOfBirth || stats.height || stats.reach || stats.stance) {
          statsUpdated += 1;
          progress[`stats:${nameKey}`] = true;
        } else {
          skipped += 1;
          console.warn(`UFCStats profile returned no labelled data for ${name}; it will be retried next time.`);
        }
      } catch (error) {
        skipped += 1;
        console.warn(`UFCStats profile skipped for ${name}: ${error.message}`);
      }
      await delay(160);
    }

    if (!progress[`wiki:${nameKey}`]) {
      try {
        const summary = await wikipediaSummary(name, matches[0]?.profileUrl);
        if (summary.extract) {
          for (const champion of matches) {
            if (!champion.bio || /part of the documented|historical UFC champion profile|lineage table/i.test(champion.bio)) {
              champion.bio = summary.extract;
              biosUpdated += 1;
            }
            if (!champion.profileUrl && summary.pageUrl) champion.profileUrl = summary.pageUrl;
            if (summary.description) {
              champion.profileDescription = summary.description;
              if ((!champion.country || champion.country === "Not yet verified") && countryFromDescription(summary.description)) {
                champion.country = countryFromDescription(summary.description);
              }
            }
          }
        }
        if (summary.extract) progress[`wiki:${nameKey}`] = true;
        else {
          skipped += 1;
          console.warn(`Wikipedia summary returned no biography for ${name}; it will be retried next time.`);
        }
      } catch (error) {
        skipped += 1;
        console.warn(`Wikipedia biography skipped for ${name}: ${error.message}`);
      }
      await delay(100);
    }
    fs.writeFileSync(PROGRESS_FILE, `${JSON.stringify(progress, null, 2)}\n`);
  }

  fs.writeFileSync(CHAMPIONS_FILE, `${JSON.stringify(champions, null, 2)}\n`);
  console.log(`Champion profile enrichment finished. UFCStats profiles fetched: ${statsUpdated}; biographies added/updated: ${biosUpdated}; skips: ${skipped}.`);
  console.log("Profile imports preserve existing manual data and can be safely run again.");
}

if (require.main === module) main().catch((error) => { console.error(`Profile enrichment failed: ${error.message}`); process.exitCode = 1; });
module.exports = { parseUfcStatsProfile, lineValue, normalize, countryFromDescription };
