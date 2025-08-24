import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
    },
    fullName: {
      type: String,
      required: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    profilePic: {
      type: String,
      default: "",
    },

    lastSeen: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

userSchema.index({ lastSeen: -1 });

userSchema.statics.markSeenNow = function (userId) {
  return this.findByIdAndUpdate(
    userId,
    { $set: { lastSeen: new Date() } },
    { new: true, select: "_id lastSeen", runValidators: false }
  );
};

const User = mongoose.model("User", userSchema);
export default User;
