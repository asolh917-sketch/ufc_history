const archive = require("../services/archiveService");
const Champion = require("../models/Champion");
const Fight = require("../models/Fight");
const mongoose = require("mongoose");

const slugify = (value) => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const text = (value) => String(value || "").trim();
const championFields = ["name", "nickname", "division", "country", "titleWonDate", "current", "titleDefenses", "reigns", "reignCount", "interimReigns", "photoUrl", "photoCredit", "profileUrl", "ufcStatsUrl", "profileDescription", "bio", "highlight", "ufcRecord", "dateOfBirth", "height", "reach", "stance", "sourceLabel", "sourceUrl"];
const fightFields = ["fighterA", "fighterB", "fighterAProfileUrl", "fighterBProfileUrl", "winner", "outcome", "event", "date", "division", "method", "round", "time", "titleType", "scorecards", "statistics", "note", "result", "sourceLabel", "sourceUrl", "officialSourceLabel", "officialSourceUrl", "sourceVerifiedAt", "dataStatus", "externalId"];
const pickFields = (body, fields) => Object.fromEntries(fields.filter((field) => body[field] !== undefined).map((field) => [field, body[field]]));
const dbReady = () => mongoose.connection.readyState === 1;

exports.champions = async (req, res, next) => {
  try {
    const champions = await archive.getChampions({ q: req.query.q || "", division: req.query.division || "", current: req.query.current === "true" ? true : req.query.current === "false" ? false : undefined });
    res.json({ count: champions.length, data: champions });
  } catch (error) { next(error); }
};
exports.fights = async (req, res, next) => {
  try {
    const fights = await archive.getFights({ q: req.query.q || "", division: req.query.division || "", titleType: req.query.type || "", year: req.query.year || "" });
    res.json({ count: fights.length, data: fights });
  } catch (error) { next(error); }
};
exports.divisions = async (req, res, next) => {
  try { const divisions = await archive.getDivisionData(); res.json({ count: divisions.length, data: divisions }); }
  catch (error) { next(error); }
};
exports.statistics = async (req, res, next) => {
  try { res.json(await archive.getStatistics()); } catch (error) { next(error); }
};

exports.createChampion = async (req, res, next) => {
  try {
    if (!dbReady()) return res.status(503).json({ error: "MongoDB is not connected." });
    const payload = pickFields(req.body, championFields);
    payload.name = text(payload.name);
    payload.division = text(payload.division);
    payload.slug = `${slugify(payload.name)}-${slugify(payload.division)}`;
    payload.titleWonDate = new Date(payload.titleWonDate);
    const record = await Champion.create(payload);
    res.status(201).json({ data: record });
  } catch (error) { next(error); }
};
exports.updateChampion = async (req, res, next) => {
  try {
    if (!dbReady()) return res.status(503).json({ error: "MongoDB is not connected." });
    const payload = pickFields(req.body, championFields);
    if (payload.name || payload.division) {
      const existing = await Champion.findById(req.params.id).select("name division").lean();
      if (!existing) return res.status(404).json({ error: "Champion not found." });
      payload.slug = `${slugify(payload.name || existing.name)}-${slugify(payload.division || existing.division)}`;
    }
    if (payload.titleWonDate) payload.titleWonDate = new Date(payload.titleWonDate);
    const record = await Champion.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
    if (!record) return res.status(404).json({ error: "Champion not found." });
    res.json({ data: record });
  } catch (error) { next(error); }
};
exports.deleteChampion = async (req, res, next) => {
  try {
    if (!dbReady()) return res.status(503).json({ error: "MongoDB is not connected." });
    const record = await Champion.findByIdAndUpdate(req.params.id, { archived: true }, { new: true });
    if (!record) return res.status(404).json({ error: "Champion not found." });
    res.json({ archived: true });
  } catch (error) { next(error); }
};
exports.createFight = async (req, res, next) => {
  try {
    if (!dbReady()) return res.status(503).json({ error: "MongoDB is not connected." });
    const payload = pickFields(req.body, fightFields);
    payload.fighterA = text(payload.fighterA);
    payload.fighterB = text(payload.fighterB);
    payload.date = new Date(payload.date);
    payload.slug = `${payload.date.toISOString().slice(0, 10)}-${slugify(payload.fighterA)}-vs-${slugify(payload.fighterB)}-${slugify(payload.event)}`;
    const linkedChampions = await Champion.find({ name: { $in: [payload.fighterA, payload.fighterB] } }).select("_id").lean();
    payload.championProfiles = linkedChampions.map((champion) => champion._id);
    const record = await Fight.create(payload);
    res.status(201).json({ data: record });
  } catch (error) { next(error); }
};
exports.updateFight = async (req, res, next) => {
  try {
    if (!dbReady()) return res.status(503).json({ error: "MongoDB is not connected." });
    const payload = pickFields(req.body, fightFields);
    const existing = await Fight.findById(req.params.id).select("fighterA fighterB event date").lean();
    if (!existing) return res.status(404).json({ error: "Fight not found." });
    if (payload.date) payload.date = new Date(payload.date);
    const fighterA = text(payload.fighterA || existing.fighterA);
    const fighterB = text(payload.fighterB || existing.fighterB);
    const event = text(payload.event || existing.event);
    const date = payload.date || existing.date;
    payload.slug = `${new Date(date).toISOString().slice(0, 10)}-${slugify(fighterA)}-vs-${slugify(fighterB)}-${slugify(event)}`;
    const linkedChampions = await Champion.find({ name: { $in: [fighterA, fighterB] } }).select("_id").lean();
    payload.championProfiles = linkedChampions.map((champion) => champion._id);
    const record = await Fight.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
    if (!record) return res.status(404).json({ error: "Fight not found." });
    res.json({ data: record });
  } catch (error) { next(error); }
};
exports.deleteFight = async (req, res, next) => {
  try {
    if (!dbReady()) return res.status(503).json({ error: "MongoDB is not connected." });
    const record = await Fight.findByIdAndUpdate(req.params.id, { archived: true }, { new: true });
    if (!record) return res.status(404).json({ error: "Fight not found." });
    res.json({ archived: true });
  } catch (error) { next(error); }
};
