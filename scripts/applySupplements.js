/*
 * Merge manually checked supplemental divisional title bouts into the JSON seed.
 * Manual official-source records take precedence over automatic secondary imports.
 */
const fs = require("fs");
const path = require("path");
const dataDir = path.join(__dirname, "..", "data");
const fightsPath = path.join(dataDir, "fights.json");
const supplementalPath = path.join(dataDir, "supplemental-fights.json");

const slugify = (value) => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const key = (fight) => `${String(fight.date).slice(0, 10)}|${fight.division}|${[slugify(fight.fighterA), slugify(fight.fighterB)].sort().join("|")}`;

const current = JSON.parse(fs.readFileSync(fightsPath, "utf8"));
const manual = JSON.parse(fs.readFileSync(supplementalPath, "utf8"));
const records = new Map(current.map((fight) => [key(fight), fight]));
let added = 0;
let replaced = 0;
for (const fight of manual) {
  const fightKey = key(fight);
  if (records.has(fightKey)) replaced += 1;
  else added += 1;
  records.set(fightKey, { ...records.get(fightKey), ...fight, dataStatus: fight.dataStatus || "verified" });
}
const result = [...records.values()].sort((a, b) => new Date(b.date) - new Date(a.date));
fs.writeFileSync(fightsPath, `${JSON.stringify(result, null, 2)}\n`);
console.log(`Supplemental title bouts merged: ${added} added, ${replaced} refreshed; ${result.length} total fight records.`);
