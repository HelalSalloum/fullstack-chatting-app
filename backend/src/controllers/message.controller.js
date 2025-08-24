import mongoose from "mongoose";
import User from "../models/user.model.js";
import Message from "../models/message.model.js";
import cloudinary from "../lib/cloudinary.js";
import { getReceiverSocketId, io } from "../lib/socket.js";
import MessageReaction from "../models/message.reaction.js";

const { Types } = mongoose;

async function summarize(messageId) {
  const id = new Types.ObjectId(messageId);
  return MessageReaction.aggregate([
    { $match: { messageId: id } },
    { $group: { _id: "$emoji", count: { $sum: 1 } } },
    { $project: { emoji: "$_id", count: 1, _id: 0 } },
    { $sort: { count: -1 } },
  ]);
}

export const getUsersForSidebar = async (req, res) => {
  try {
    const loggedInUserId = req.user._id;
    const filteredUsers = await User.find({ _id: { $ne: loggedInUserId } });
    res.status(200).json(filteredUsers);
  } catch (error) {
    console.log("Error in getUsersForSidebar", error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const getMessages = async (req, res) => {
  try {
    const { id: userToChatId } = req.params;
    const senderId = req.user._id;

    const messages = await Message.find({
      $or: [
        { senderId: senderId, receiverId: userToChatId },
        { senderId: userToChatId, receiverId: senderId },
      ],
    });

    res.status(200).json(messages);
  } catch (error) {
    console.log("Error in getMessages", error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const sendMessage = async (req, res) => {
  try {
    const { id: receiverId } = req.params;
    const { text, image } = req.body;
    const senderId = req.user._id;

    let imageUrl;
    if (image) {
      const uploadResponse = await cloudinary.uploader.upload(image);
      imageUrl = uploadResponse.secure_url;
    }

    const newMessage = new Message({
      senderId,
      receiverId,
      text,
      image: imageUrl,
    });
    await newMessage.save();

    const receiverSocketId = getReceiverSocketId(receiverId);
    if (receiverSocketId)
      io.to(receiverSocketId).emit("newMessage", newMessage);

    res.status(201).json(newMessage);
  } catch (error) {
    console.log("Error in sendMessage", error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const toggleReaction = async (req, res) => {
  const { id } = req.params;
  const { emoji } = req.body;
  if (!emoji) return res.status(400).json({ error: "emoji is required" });
  if (!Types.ObjectId.isValid(id))
    return res.status(400).json({ error: "invalid messageId" });

  const messageId = new Types.ObjectId(id);
  const userId = new Types.ObjectId(req.user._id);

  try {
    const existing = await MessageReaction.findOne({
      messageId,
      userId,
      emoji,
    });
    if (existing) {
      await existing.deleteOne();
    } else {
      await MessageReaction.create({ messageId, userId, emoji });
    }

    const [summary, mine] = await Promise.all([
      summarize(id),
      MessageReaction.find({ messageId, userId }).distinct("emoji"),
    ]);

    res.json({ messageId: id, summary, mine });
  } catch (e) {
    if (e?.code === 11000) {
      const [summary, mine] = await Promise.all([
        summarize(id),
        MessageReaction.find({ messageId, userId }).distinct("emoji"),
      ]);
      return res.json({ messageId: id, summary, mine });
    }
    console.error(e);
    res.status(500).json({ error: "Failed to toggle reaction" });
  }
};

export const getReactions = async (req, res) => {
  const { id } = req.params;
  if (!Types.ObjectId.isValid(id))
    return res.json({ messageId: id, summary: [], mine: [] });

  const messageId = new Types.ObjectId(id);
  const userId = new Types.ObjectId(req.user._id);

  try {
    const [summary, mine] = await Promise.all([
      summarize(id),
      MessageReaction.find({ messageId, userId }).distinct("emoji"),
    ]);
    res.json({ messageId: id, summary, mine });
  } catch (e) {
    console.error("getReactions error:", e);
    res.status(500).json({ error: "Failed to load reactions" });
  }
};
