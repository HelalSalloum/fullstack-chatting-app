import mongoose from "mongoose";

const messageReactionSchema = new mongoose.Schema({
  messageId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Message",
    required: true,
    index: true,
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  emoji: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

messageReactionSchema.index(
  { messageId: 1, userId: 1, emoji: 1 },
  { unique: true }
);

const MessageReaction = mongoose.model(
  "MessageReaction",
  messageReactionSchema
);

export default MessageReaction;
