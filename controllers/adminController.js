const mongoose = require("mongoose");
const Champion = require("../models/Champion");
const Fight = require("../models/Fight");
const archive = require("../services/archiveService");

const dbReady = () => mongoose.connection.readyState === 1;
const slugify = (value) => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const formValue = (value) => String(value || "").trim();

function requireDatabase(req, res) {
  if (dbReady()) return true;
  req.flash("error", "Database editing is unavailable because MongoDB is not connected. Public browsing still works from the JSON archive.");
  res.redirect("/admin");
  return false;
}

exports.dashboard = async (req, res, next) => {
  try {
    const [champions, fights, stats] = await Promise.all([archive.getChampions(), archive.getFights(), archive.getStatistics()]);
    res.render("admin/dashboard", {
      pageTitle: "Archive control room", activePage: "admin",
      stats, latestChampions: champions.slice(0, 8), latestFights: fights.slice(0, 8), databaseConnected: dbReady()
    });
  } catch (error) { next(error); }
};

exports.champions = async (req, res, next) => {
  try {
    const filters = { q: req.query.q || "", division: req.query.division || "" };
    const champions = await archive.getChampions(filters);
    res.render("admin/champions", { pageTitle: "Manage champions", activePage: "admin", champions, divisions: archive.divisions, filters });
  } catch (error) { next(error); }
};

exports.newChampion = (req, res) => res.render("admin/champion-form", {
  pageTitle: "Add champion", activePage: "admin", formTitle: "Add champion profile", action: "/admin/champions", champion: {}, divisions: archive.divisions
});

exports.editChampion = async (req, res, next) => {
  try {
    const champion = await Champion.findById(req.params.id).lean();
    if (!champion) return res.status(404).render("errors/404", { pageTitle: "Champion not found", activePage: "admin" });
    res.render("admin/champion-form", {
      pageTitle: `Edit ${champion.name}`, activePage: "admin", formTitle: `Edit ${champion.name}`,
      action: `/admin/champions/${champion._id}`, champion, divisions: archive.divisions
    });
  } catch (error) { next(error); }
};

exports.createChampion = async (req, res, next) => {
  try {
    if (!requireDatabase(req, res)) return;
    const name = formValue(req.body.name);
    const division = formValue(req.body.division);
    await Champion.create({
      slug: `${slugify(name)}-${slugify(division)}`,
      name, nickname: formValue(req.body.nickname), division, country: formValue(req.body.country),
      titleWonDate: new Date(req.body.titleWonDate), current: req.body.current === "on",
      titleDefenses: req.body.titleDefenses === "" ? null : Number(req.body.titleDefenses),
      photoUrl: formValue(req.body.photoUrl), photoCredit: formValue(req.body.photoCredit),
      profileUrl: formValue(req.body.profileUrl), ufcStatsUrl: formValue(req.body.ufcStatsUrl), bio: formValue(req.body.bio), highlight: formValue(req.body.highlight),
      ufcRecord: formValue(req.body.ufcRecord), dateOfBirth: formValue(req.body.dateOfBirth), height: formValue(req.body.height), reach: formValue(req.body.reach), stance: formValue(req.body.stance),
      sourceLabel: formValue(req.body.sourceLabel), sourceUrl: formValue(req.body.sourceUrl),
      reigns: req.body.reignsJson ? JSON.parse(req.body.reignsJson) : []
    });
    req.flash("success", `${name} was added to the archive.`);
    res.redirect("/admin/champions");
  } catch (error) { next(error); }
};

exports.updateChampion = async (req, res, next) => {
  try {
    if (!requireDatabase(req, res)) return;
    const name = formValue(req.body.name);
    const division = formValue(req.body.division);
    const update = {
      name, nickname: formValue(req.body.nickname), division, country: formValue(req.body.country),
      titleWonDate: new Date(req.body.titleWonDate), current: req.body.current === "on",
      titleDefenses: req.body.titleDefenses === "" ? null : Number(req.body.titleDefenses),
      photoUrl: formValue(req.body.photoUrl), photoCredit: formValue(req.body.photoCredit),
      profileUrl: formValue(req.body.profileUrl), ufcStatsUrl: formValue(req.body.ufcStatsUrl), bio: formValue(req.body.bio), highlight: formValue(req.body.highlight),
      ufcRecord: formValue(req.body.ufcRecord), dateOfBirth: formValue(req.body.dateOfBirth), height: formValue(req.body.height), reach: formValue(req.body.reach), stance: formValue(req.body.stance),
      sourceLabel: formValue(req.body.sourceLabel), sourceUrl: formValue(req.body.sourceUrl),
      reigns: req.body.reignsJson ? JSON.parse(req.body.reignsJson) : []
    };
    update.slug = `${slugify(name)}-${slugify(division)}`;
    await Champion.findByIdAndUpdate(req.params.id, update, { runValidators: true });
    req.flash("success", `${name} was updated.`);
    res.redirect("/admin/champions");
  } catch (error) { next(error); }
};

exports.deleteChampion = async (req, res, next) => {
  try {
    if (!requireDatabase(req, res)) return;
    await Champion.findByIdAndUpdate(req.params.id, { archived: true });
    req.flash("success", "Champion profile archived. It is hidden from public pages but preserved in MongoDB.");
    res.redirect("/admin/champions");
  } catch (error) { next(error); }
};

exports.fights = async (req, res, next) => {
  try {
    const filters = { q: req.query.q || "", division: req.query.division || "" };
    const fights = await archive.getFights(filters);
    res.render("admin/fights", { pageTitle: "Manage title fights", activePage: "admin", fights, divisions: archive.divisions, filters });
  } catch (error) { next(error); }
};

exports.newFight = (req, res) => res.render("admin/fight-form", {
  pageTitle: "Add title fight", activePage: "admin", formTitle: "Add title-fight record", action: "/admin/fights", fight: {}, divisions: archive.divisions
});

exports.editFight = async (req, res, next) => {
  try {
    const fight = await Fight.findById(req.params.id).lean();
    if (!fight) return res.status(404).render("errors/404", { pageTitle: "Fight not found", activePage: "admin" });
    res.render("admin/fight-form", {
      pageTitle: `Edit ${fight.event}`, activePage: "admin", formTitle: `Edit ${fight.event}`,
      action: `/admin/fights/${fight._id}`, fight, divisions: archive.divisions
    });
  } catch (error) { next(error); }
};

function fightPayload(body) {
  const fighterA = formValue(body.fighterA);
  const fighterB = formValue(body.fighterB);
  const outcome = formValue(body.outcome) || "win";
  const winner = outcome === "win" ? formValue(body.winner) : "";
  return {
    slug: `${body.date}-${slugify(fighterA)}-vs-${slugify(fighterB)}-${slugify(body.event)}`,
    fighterA, fighterB, winner, outcome, event: formValue(body.event), date: new Date(body.date),
    division: formValue(body.division), method: formValue(body.method),
    round: body.round === "" ? null : Number(body.round), time: formValue(body.time),
    titleType: formValue(body.titleType) || "unclassified", note: formValue(body.note),
    result: formValue(body.result) || (outcome === "draw" ? "Draw" : outcome === "no-contest" ? "No contest" : `${winner} def. ${winner === fighterA ? fighterB : fighterA}`),
    sourceLabel: formValue(body.sourceLabel), sourceUrl: formValue(body.sourceUrl),
    officialSourceLabel: formValue(body.officialSourceLabel), officialSourceUrl: formValue(body.officialSourceUrl),
    scorecards: formValue(body.scorecards).split("\n").map((item) => item.trim()).filter(Boolean),
    dataStatus: formValue(body.dataStatus) || "partial", sourceVerifiedAt: body.dataStatus === "verified" ? new Date() : null
  };
}

exports.createFight = async (req, res, next) => {
  try {
    if (!requireDatabase(req, res)) return;
    const payload = fightPayload(req.body);
    const linkedChampions = await Champion.find({ name: { $in: [payload.fighterA, payload.fighterB] } }).select("_id").lean();
    payload.championProfiles = linkedChampions.map((champion) => champion._id);
    await Fight.create(payload);
    req.flash("success", "Title-fight record added.");
    res.redirect("/admin/fights");
  } catch (error) { next(error); }
};

exports.updateFight = async (req, res, next) => {
  try {
    if (!requireDatabase(req, res)) return;
    const payload = fightPayload(req.body);
    const linkedChampions = await Champion.find({ name: { $in: [payload.fighterA, payload.fighterB] } }).select("_id").lean();
    payload.championProfiles = linkedChampions.map((champion) => champion._id);
    await Fight.findByIdAndUpdate(req.params.id, payload, { runValidators: true });
    req.flash("success", "Title-fight record updated.");
    res.redirect("/admin/fights");
  } catch (error) { next(error); }
};

exports.deleteFight = async (req, res, next) => {
  try {
    if (!requireDatabase(req, res)) return;
    await Fight.findByIdAndUpdate(req.params.id, { archived: true });
    req.flash("success", "Fight record archived. It is hidden from public pages but preserved in MongoDB.");
    res.redirect("/admin/fights");
  } catch (error) { next(error); }
};
