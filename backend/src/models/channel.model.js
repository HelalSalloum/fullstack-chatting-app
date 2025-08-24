import mongoose from "mongoose";
import crypto from "crypto";
const { Schema, Types } = mongoose;

const channelSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    creatorId: {
      type: Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    members: [{ type: Types.ObjectId, ref: "User", index: true }],
    joinToken: { type: String, index: true, unique: true },
  },
  { timestamps: true }
);

channelSchema.statics.newToken = function () {
  return crypto.randomBytes(16).toString("hex");
};

export default mongoose.model("Channel", channelSchema);
