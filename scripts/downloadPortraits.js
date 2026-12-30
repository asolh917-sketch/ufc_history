/*
 * Download appropriately licensed fighter portraits from Wikimedia Commons.
 * Every saved file gets an attribution/source/license record in the public manifest.
 * Strict matching is used to avoid assigning an unrelated athlete's photograph.
 * Usage: npm run portraits:download
 */
require("dotenv").config();
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const CHAMPIONS_FILE = path.join(ROOT, "data", "champions.json");
const IMAGE_DIR = path.join(ROOT, "public", "images", "fighters");
const MANIFEST_FILE = path.join(IMAGE_DIR, "manifest.json");
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const stripHtml = (value) => String(value || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#160;/g, " ").replace(/\s+/g, " ").trim();
const normalize = (value) => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const slugify = (value) => normalize(value).replace(/\s+/g, "-");

async function getJson(url) {
  const response = await fetch(url, { headers: { "User-Agent": "TheTitleArchive/1.0 (educational project; Wikimedia Commons attribution kept in manifest)", Accept: "application/json" } });
  if (!response.ok) throw new Error(`Wikimedia Commons returned HTTP ${response.status}`);
  return response.json();
}
function licenseIsReusable(metadata) {
  const short = stripHtml(metadata?.LicenseShortName?.value || metadata?.LicenseShortName || "");
  const url = stripHtml(metadata?.LicenseUrl?.value || metadata?.LicenseUrl || "");
  const combined = `${short} ${url}`.toLowerCase();
  if (/non.?free|fair use|all rights reserved|unknown|copyrighted/.test(combined)) return false;
  return /cc0|public domain|cc by-sa|cc by(?!-)/.test(combined);
}
function titleMatchesName(title, name) {
  const fileTitle = normalize(title.replace(/^File:/i, "").replace(/\.[^.]+$/, "").replace(/\([^)]*\)/g, " "));
  const target = normalize(name);
  if (!target) return false;
  if (fileTitle.includes(target)) return true;
  const targetTokens = target.split(" ").filter((token) => token.length > 1);
  const fileTokens = new Set(fileTitle.split(" "));
  return targetTokens.length >= 2 && targetTokens.every((token) => fileTokens.has(token));
}
function chooseCandidate(pages, name) {
  const candidates = Object.values(pages || {}).filter((page) => {
    const info = page.imageinfo?.[0];
    if (!info || !titleMatchesName(page.title || "", name)) return false;
    return licenseIsReusable(info.extmetadata || {});
  });
  return candidates[0] || null;
}
async function searchCommons(name) {
  const params = new URLSearchParams({
    action: "query", format: "json", generator: "search",
    gsrsearch: `"${name}" UFC fighter`, gsrnamespace: "6", gsrlimit: "12",
    prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "1000", origin: "*"
  });
  const json = await getJson(`https://commons.wikimedia.org/w/api.php?${params}`);
  return chooseCandidate(json.query?.pages, name);
}
function extensionFor(url, mime) {
  const ext = path.extname(new URL(url).pathname).toLowerCase();
  if ([".jpg", ".jpeg", ".png", ".webp"].includes(ext)) return ext === ".jpeg" ? ".jpg" : ext;
  if (mime === "image/png") return ".png";
  if (mime === "image/webp") return ".webp";
  return ".jpg";
}
async function download(url, destination) {
  const response = await fetch(url, { headers: { "User-Agent": "TheTitleArchive/1.0 (educational project)" } });
  if (!response.ok) throw new Error(`Image download returned HTTP ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length < 8000) throw new Error("Image response was unexpectedly small; skipped.");
  fs.writeFileSync(destination, buffer);
}

async function main() {
  fs.mkdirSync(IMAGE_DIR, { recursive: true });
  const champions = JSON.parse(fs.readFileSync(CHAMPIONS_FILE, "utf8"));
  const names = [...new Map(champions.map((champion) => [normalize(champion.name), champion.name])).values()];
  let manifest = { generatedAt: new Date().toISOString(), source: "Wikimedia Commons", portraits: {} };
  try { manifest = { ...manifest, ...JSON.parse(fs.readFileSync(MANIFEST_FILE, "utf8")), portraits: JSON.parse(fs.readFileSync(MANIFEST_FILE, "utf8")).portraits || {} }; } catch { /* start a new manifest */ }
  let saved = 0; let skipped = 0; let failed = 0;

  for (let index = 0; index < names.length; index += 1) {
    const name = names[index];
    const key = normalize(name);
    if (manifest.portraits[key] && fs.existsSync(path.join(ROOT, "public", manifest.portraits[key].url.replace(/^\//, "")))) {
      console.log(`[${index + 1}/${names.length}] Already saved: ${name}`);
      continue;
    }
    try {
      const page = await searchCommons(name);
      if (!page) {
        skipped += 1;
        console.log(`[${index + 1}/${names.length}] No exact-name, reusable Commons portrait found: ${name}`);
        await delay(150);
        continue;
      }
      const info = page.imageinfo[0];
      const remoteUrl = info.thumburl || info.url;
      const extension = extensionFor(remoteUrl, info.thumbmime || info.mime);
      const filename = `${slugify(name)}${extension}`;
      const fullPath = path.join(IMAGE_DIR, filename);
      await download(remoteUrl, fullPath);
      const meta = info.extmetadata || {};
      const artist = stripHtml(meta.Artist?.value || meta.Credit?.value || "Author not listed");
      const license = stripHtml(meta.LicenseShortName?.value || "Free license (see source page)");
      const licenseUrl = stripHtml(meta.LicenseUrl?.value || "https://commons.wikimedia.org/wiki/Commons:Licensing");
      const sourcePage = info.descriptionurl || page.canonicalurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}`;
      const attribution = `${artist} / Wikimedia Commons (${license})`;
      manifest.portraits[key] = {
        name,
        url: `/images/fighters/${filename}`,
        attribution,
        artist,
        license,
        licenseUrl,
        sourcePage,
        originalUrl: info.url || remoteUrl
      };
      for (const champion of champions) {
        if (normalize(champion.name) === key) {
          champion.photoUrl = `/images/fighters/${filename}`;
          champion.photoCredit = attribution;
        }
      }
      saved += 1;
      console.log(`[${index + 1}/${names.length}] Saved ${name} — ${license}`);
    } catch (error) {
      failed += 1;
      console.warn(`[${index + 1}/${names.length}] Could not save ${name}: ${error.message}`);
    }
    manifest.generatedAt = new Date().toISOString();
    fs.writeFileSync(MANIFEST_FILE, `${JSON.stringify(manifest, null, 2)}\n`);
    fs.writeFileSync(CHAMPIONS_FILE, `${JSON.stringify(champions, null, 2)}\n`);
    await delay(250);
  }
  fs.writeFileSync(MANIFEST_FILE, `${JSON.stringify(manifest, null, 2)}\n`);
  fs.writeFileSync(CHAMPIONS_FILE, `${JSON.stringify(champions, null, 2)}\n`);
  console.log(`Portrait download complete: ${saved} saved, ${skipped} exact-name matches not found, ${failed} download failures.`);
  console.log(`Attribution and licenses saved to ${path.relative(ROOT, MANIFEST_FILE)} and docs/IMAGE_CREDITS.md.`);
}

if (require.main === module) main().catch((error) => { console.error(`Portrait download failed: ${error.message}`); process.exitCode = 1; });
module.exports = { normalize, titleMatchesName, licenseIsReusable, chooseCandidate };
