const mongoose = require("mongoose");

const CHAT_ROOMS = [
  "general", "champions", "fight-night", "heavyweight", "light-heavyweight",
  "middleweight", "welterweight", "lightweight", "featherweight", "bantamweight",
  "flyweight", "archive-lounge"
];

const messageSchema = new mongoose.Schema({
  room: { type: String, required: true, enum: CHAT_ROOMS, default: "general", index: true },
  senderId: { type: mongoose.Schema.Types.ObjectId, default: null },
  senderName: { type: String, trim: true, maxlength: 40, default: "" },
  senderRole: { type: String, enum: ["fan", "admin"], default: "fan" },
  // Kept only to read legacy admin chat records created by an earlier prototype.
  adminUsername: { type: String, trim: true, maxlength: 40, default: "" },
  content: { type: String, required: true, trim: true, minlength: 1, maxlength: 500 }
}, { timestamps: true });

messageSchema.index({ room: 1, createdAt: -1 });
module.exports = mongoose.models.Message || mongoose.model("Message", messageSchema);
