const mongoose = require("mongoose");

const reignSchema = new mongoose.Schema(
  {
    number: { type: Number, min: 1 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, default: null },
    type: { type: String, enum: ["undisputed", "interim", "vacant"], default: "undisputed" },
    status: { type: String, enum: ["current", "ended", "unknown"], default: "unknown" },
    defenses: { type: Number, min: 0, default: null },
    durationDays: { type: Number, min: 0, default: null },
    wonFromVacant: { type: Boolean, default: false },
    event: { type: String, default: "" },
    note: { type: String, default: "" }
  },
  { _id: false }
);

const championSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true, index: true },
    nickname: { type: String, default: "", trim: true },
    division: {
      type: String,
      required: true,
      enum: ["Heavyweight", "Light Heavyweight", "Middleweight", "Welterweight", "Lightweight", "Featherweight", "Bantamweight", "Flyweight"]
    },
    country: { type: String, required: true, trim: true },
    titleWonDate: { type: Date, required: true },
    current: { type: Boolean, default: false },
    archived: { type: Boolean, default: false },
    titleDefenses: { type: Number, min: 0, default: null },
    reigns: { type: [reignSchema], default: [] },
    reignCount: { type: Number, min: 0, default: 0 },
    interimReigns: { type: Number, min: 0, default: 0 },
    photoUrl: { type: String, default: "" },
    photoCredit: { type: String, default: "" },
    profileUrl: { type: String, default: "" },
    ufcStatsUrl: { type: String, default: "" },
    profileDescription: { type: String, default: "" },
    bio: { type: String, default: "" },
    highlight: { type: String, default: "" },
    ufcRecord: { type: String, default: "" },
    dateOfBirth: { type: String, default: "" },
    height: { type: String, default: "" },
    reach: { type: String, default: "" },
    stance: { type: String, default: "" },
    sourceLabel: { type: String, default: "" },
    sourceUrl: { type: String, default: "" }
  },
  { timestamps: true }
);

championSchema.index({ division: 1, titleWonDate: -1 });
championSchema.index({ current: 1, division: 1 });

module.exports = mongoose.models.Champion || mongoose.model("Champion", championSchema);
