/* Verify that every local portrait manifest entry has a file and licence attribution. */
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const file = path.join(root, "public", "images", "fighters", "manifest.json");
if (!fs.existsSync(file)) {
  console.log("No portrait manifest exists yet. Run npm run portraits:download first.");
  process.exit(0);
}
const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
const entries = Object.entries(manifest.portraits || {});
const missingFiles = [];
const missingCredits = [];
for (const [name, image] of entries) {
  const localPath = path.join(root, "public", String(image.url || "").replace(/^\//, ""));
  if (!fs.existsSync(localPath)) missingFiles.push(name);
  if (!image.artist || !image.license || !image.licenseUrl || !image.sourcePage) missingCredits.push(name);
}
console.log(`Portrait entries: ${entries.length}`);
console.log(`Missing files: ${missingFiles.length}`);
console.log(`Missing attribution/licence fields: ${missingCredits.length}`);
if (missingFiles.length) console.log(`Missing files: ${missingFiles.join(", ")}`);
if (missingCredits.length) console.log(`Missing credits: ${missingCredits.join(", ")}`);
if (missingFiles.length || missingCredits.length) process.exitCode = 1;
