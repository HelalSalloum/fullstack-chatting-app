import mongoose from "mongoose";
const { Schema, Types } = mongoose;

const channelMessageReactionSchema = new Schema(
  {
    messageId: {
      type: Types.ObjectId,
      ref: "ChannelMessage",
      required: true,
      index: true,
    },
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    emoji: { type: String, required: true },
  },
  { timestamps: true }
);

channelMessageReactionSchema.index(
  { messageId: 1, userId: 1, emoji: 1 },
  { unique: true }
);

export default mongoose.model(
  "ChannelMessageReaction",
  channelMessageReactionSchema
);
