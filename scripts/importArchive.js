/*
 * Run all archive refresh steps in a safe order. A failed remote source does not
 * prevent the next importer from running, and existing JSON files are never wiped.
 * Usage: npm run archive:refresh
 */
const { spawnSync } = require("child_process");
const path = require("path");
const tasks = [
  ["Apply checked supplemental records", "applySupplements.js"],
  ["Discover complete men's divisional title lineages", "importWikipediaHistory.js"],
  ["Enrich title bouts from UFCStats", "importUfcStatsTitleFights.js"],
  ["Enrich champion biographies and physical stats", "importFighterProfiles.js"]
];
let failed = false;
for (const [label, script] of tasks) {
  console.log(`\n=== ${label} ===`);
  const result = spawnSync(process.execPath, [path.join(__dirname, script)], {
    stdio: "inherit",
    env: process.env
  });
  if (result.error) {
    failed = true;
    console.error(`${script} could not start: ${result.error.message}`);
  } else if (result.status !== 0) {
    failed = true;
    console.warn(`${script} failed or was blocked. Other completed steps have been preserved.`);
  }
}
console.log("\nArchive refresh finished. Review docs/DATA_AUDIT_2026.md and any partial-record flags before treating the archive as complete.");
if (failed) process.exitCode = 1;
