const mongoose = require("mongoose");

const landedAttemptedSchema = new mongoose.Schema({
  landed: { type: Number, min: 0, default: null },
  attempted: { type: Number, min: 0, default: null }
}, { _id: false });

const fighterFightStatsSchema = new mongoose.Schema({
  fighter: { type: String, trim: true },
  knockdowns: { type: Number, min: 0, default: null },
  significantStrikes: { type: landedAttemptedSchema, default: () => ({}) },
  totalStrikes: { type: landedAttemptedSchema, default: () => ({}) },
  takedowns: { type: landedAttemptedSchema, default: () => ({}) },
  submissionAttempts: { type: Number, min: 0, default: null },
  passes: { type: Number, min: 0, default: null },
  reversals: { type: Number, min: 0, default: null }
}, { _id: false });

const fightSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    fighterA: { type: String, required: true, trim: true },
    fighterB: { type: String, required: true, trim: true },
    fighterAProfileUrl: { type: String, default: "" },
    fighterBProfileUrl: { type: String, default: "" },
    winner: { type: String, default: "", trim: true },
    outcome: { type: String, enum: ["win", "draw", "no-contest", "unknown"], default: "win" },
    event: { type: String, required: true, trim: true },
    date: { type: Date, required: true },
    division: {
      type: String,
      required: true,
      enum: ["Heavyweight", "Light Heavyweight", "Middleweight", "Welterweight", "Lightweight", "Featherweight", "Bantamweight", "Flyweight"]
    },
    method: { type: String, default: "Result detail not yet verified", trim: true },
    round: { type: Number, min: 1, max: 5, default: null },
    time: { type: String, default: "", trim: true },
    archived: { type: Boolean, default: false },
    titleType: { type: String, enum: ["undisputed", "interim", "vacant", "unclassified"], default: "unclassified" },
    scorecards: { type: [String], default: [] },
    statistics: { type: [fighterFightStatsSchema], default: [] },
    note: { type: String, default: "" },
    result: { type: String, default: "" },
    sourceLabel: { type: String, default: "" },
    sourceUrl: { type: String, default: "" },
    officialSourceLabel: { type: String, default: "" },
    officialSourceUrl: { type: String, default: "" },
    sourceVerifiedAt: { type: Date, default: null },
    dataStatus: { type: String, enum: ["verified", "partial", "needs-review"], default: "partial" },
    externalId: { type: String, default: "" },
    championProfiles: [{ type: mongoose.Schema.Types.ObjectId, ref: "Champion" }]
  },
  { timestamps: true }
);

fightSchema.index({ date: -1, division: 1 });
fightSchema.index({ event: 1 });
fightSchema.index({ fighterA: 1, fighterB: 1 });
fightSchema.index({ titleType: 1, dataStatus: 1 });

module.exports = mongoose.models.Fight || mongoose.model("Fight", fightSchema);
