const mongoose = require("mongoose");
const passportLocalMongoose = require("passport-local-mongoose");

const adminSchema = new mongoose.Schema(
  {
    displayName: { type: String, trim: true, default: "Archive administrator" },
    role: { type: String, enum: ["admin", "editor"], default: "admin" },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

// The book introduces Passport + passport-local-mongoose for hashed credentials.
adminSchema.plugin(passportLocalMongoose, {
  usernameField: "username",
  errorMessages: { UserExistsError: "That administrator username is already in use." }
});

module.exports = mongoose.models.Admin || mongoose.model("Admin", adminSchema);
