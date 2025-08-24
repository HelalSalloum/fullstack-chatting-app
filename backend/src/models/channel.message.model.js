import mongoose from "mongoose";
const { Schema, Types } = mongoose;

const channelMessageSchema = new Schema(
  {
    channelId: {
      type: Types.ObjectId,
      ref: "Channel",
      required: true,
      index: true,
    },
    senderId: {
      type: Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    text: { type: String, trim: true },
    image: { type: String, trim: true },
  },
  { timestamps: true }
);

export default mongoose.model("ChannelMessage", channelMessageSchema);
