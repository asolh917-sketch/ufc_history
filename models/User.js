const mongoose = require("mongoose");
const passportLocalMongoose = require("passport-local-mongoose");

const userSchema = new mongoose.Schema(
  {
    displayName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 50
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254
    },
    status: {
      type: String,
      enum: ["active", "banned", "deleted"],
      default: "active",
      index: true
    },
    banReason: { type: String, trim: true, maxlength: 500, default: "" },
    bannedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.plugin(passportLocalMongoose, {
  usernameField: "username",
  errorMessages: {
    UserExistsError: "That fan username is already registered."
  }
});

module.exports = mongoose.models.User || mongoose.model("User", userSchema);
