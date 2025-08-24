import cloudinary from "../lib/cloudinary.js";
import crypto from "crypto";
import mongoose from "mongoose";
import Channel from "../models/channel.model.js";
import ChannelMessage from "../models/channel.message.model.js";
import { io } from "../lib/socket.js";

import User from "../models/user.model.js";

function toIdString(v) {
  if (!v) return "";
  try {
    if (typeof v === "object") {
      if (v._id) return String(v._id);
      if (typeof v.toString === "function") return String(v.toString());
    }
    return String(v);
  } catch {
    return "";
  }
}

export const getChannelMembers = async (req, res) => {
  try {
    const { id } = req.params;

    if (!Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid channel id" });
    }

    const channel = await Channel.findById(id).select("members").lean();
    if (!channel) return res.status(404).json({ error: "Channel not found" });

    const memberIds = [
      ...new Set((channel.members || []).map((m) => m.toString())),
    ];
    if (memberIds.length === 0) return res.status(200).json([]);

    const members = await User.find({ _id: { $in: memberIds } })
      .select("_id fullName profilePic lastSeen")
      .lean();

    members.sort((a, b) => {
      const ta = a.lastSeen
        ? new Date(a.lastSeen).getTime()
        : Number.NEGATIVE_INFINITY;
      const tb = b.lastSeen
        ? new Date(b.lastSeen).getTime()
        : Number.NEGATIVE_INFINITY;
      if (tb !== ta) return tb - ta;
      return (a.fullName || "").localeCompare(b.fullName || "");
    });

    res.status(200).json(members);
  } catch (error) {
    console.log("Error in getChannelMembers:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

import ChannelMessageReaction from "../models/channelMessage.reaction.js";

const { Types } = mongoose;

export async function createChannel(req, res) {
  const { name, description = "" } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: "name is required" });

  const token = Channel.newToken
    ? Channel.newToken()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

  const channel = await Channel.create({
    name: name.trim(),
    description: description.trim(),
    creatorId: req.user._id,
    members: [req.user._id],
    joinToken: token,
  });
  res.status(201).json(channel);
}

export async function getInvite(req, res) {
  const { id } = req.params;
  const userId = String(req.user._id);
  const channel = await Channel.findById(id);
  if (!channel) return res.status(404).json({ error: "Channel not found" });

  const me = String(req.user._id);
  const isOwner = String(ch.creatorId) === me;
  if (!isOwner) return res.status(403).json({ error: "You are not the owner" });

  res.json({ joinToken: channel.joinToken });
}

export async function regenerateInvite(req, res) {
  const { id } = req.params;
  const channel = await Channel.findById(id);
  if (!channel) return res.status(404).json({ error: "Channel not found" });

  if (String(channel.creatorId) !== String(req.user._id)) {
    return res
      .status(403)
      .json({ error: "Only creator can regenerate invite" });
  }

  channel.joinToken = Channel.newToken
    ? Channel.newToken()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
  await channel.save();
  res.json({ joinToken: channel.joinToken });
}

export const listMyChannels = async (req, res) => {
  try {
    const userId = req.user._id;
    const channels = await Channel.find({ members: userId }).sort({
      updatedAt: -1,
    });
    res.json(channels);
  } catch (e) {
    console.error("listMyChannels", e);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const getChannel = async (req, res) => {
  try {
    const { id } = req.params;
    if (!Types.ObjectId.isValid(id))
      return res.status(404).json({ error: "Channel not found" });

    const channel = await Channel.findById(id);
    if (!channel) return res.status(404).json({ error: "Channel not found" });

    if (!channel.members.map(String).includes(String(req.user._id))) {
      return res.status(403).json({ error: "Not a member of this channel" });
    }

    res.json(channel);
  } catch (e) {
    console.error("getChannel", e);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const updateChannel = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description } = req.body;
    if (!Types.ObjectId.isValid(id))
      return res.status(404).json({ error: "Channel not found" });

    const channel = await Channel.findById(id);
    if (!channel) return res.status(404).json({ error: "Channel not found" });

    if (String(channel.creatorId) !== String(req.user._id)) {
      return res
        .status(403)
        .json({ error: "Only the creator can update this channel" });
    }

    if (name !== undefined) channel.name = String(name).trim();
    if (description !== undefined)
      channel.description = String(description).trim();

    await channel.save();
    res.json(channel);
  } catch (e) {
    console.error("updateChannel", e);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const getChannelByToken = async (req, res) => {
  try {
    const { token } = req.params;
    const channel = await Channel.findOne({ joinToken: token });
    if (!channel) return res.status(404).json({ error: "Invalid invite link" });
    res.json({
      _id: channel._id,
      name: channel.name,
      description: channel.description,
    });
  } catch (e) {
    console.error("getChannelByToken", e);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const joinByToken = async (req, res) => {
  const { token } = req.params;
  const userId = req.user._id;

  const channel = await Channel.findOne({ joinToken: token });
  if (!channel)
    return res.status(404).json({ error: "Invalid or expired invite" });

  const already = channel.members.some((m) => String(m) === String(userId));
  if (!already) {
    channel.members.push(userId);
    await channel.save();
  }
  res.json(channel);
};

export const listChannelMessages = async (req, res) => {
  try {
    const { id } = req.params;
    if (!Types.ObjectId.isValid(id))
      return res.status(404).json({ error: "Channel not found" });

    const channel = await Channel.findById(id);
    if (!channel) return res.status(404).json({ error: "Channel not found" });

    if (!channel.members.map(String).includes(String(req.user._id))) {
      return res.status(403).json({ error: "Not a member of this channel" });
    }

    const { limit = 50, before } = req.query;
    const q = { channelId: id };
    if (before && Types.ObjectId.isValid(before))
      q._id = { $lt: new Types.ObjectId(before) };

    const messages = await ChannelMessage.find(q)
      .sort({ _id: -1 })
      .limit(Number(limit));

    res.json(messages.reverse());
  } catch (e) {
    console.error("listChannelMessages", e);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const sendChannelMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { text, image } = req.body;
    const senderId = req.user._id;

    let imageUrl;
    if (image) {
      const up = await cloudinary.uploader.upload(image);
      imageUrl = up.secure_url;
    }

    const msg = await ChannelMessage.create({
      channelId: id,
      senderId,
      text: text?.trim() || "",
      image: imageUrl,
    });

    io.to(`channel:${id}`).emit("channel:newMessage", msg);
    res.status(201).json(msg);
  } catch (e) {
    console.error("sendChannelMessage", e);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

async function summarizeChannelReactions(messageId) {
  const id = new mongoose.Types.ObjectId(messageId);
  const summary = await ChannelMessageReaction.aggregate([
    { $match: { messageId: id } },
    { $group: { _id: "$emoji", count: { $sum: 1 } } },
    { $project: { emoji: "$_id", count: 1, _id: 0 } },
    { $sort: { count: -1 } },
  ]);
  return summary;
}

export async function toggleChannelReaction(req, res) {
  const { channelId, messageId } = req.params;
  const userId = req.user._id;
  const { emoji } = req.body;
  if (!emoji) return res.status(400).json({ error: "emoji is required" });

  const channel = await Channel.findById(channelId);
  if (!channel) return res.status(404).json({ error: "Channel not found" });
  if (!channel.members.map(String).includes(String(userId))) {
    return res.status(403).json({ error: "Not a member of this channel" });
  }

  try {
    const existing = await ChannelMessageReaction.findOne({
      messageId,
      userId,
      emoji,
    });
    if (existing) {
      await existing.deleteOne();
    } else {
      await ChannelMessageReaction.create({ messageId, userId, emoji });
    }

    const [summary, mine] = await Promise.all([
      summarizeChannelReactions(messageId),
      ChannelMessageReaction.find({ messageId, userId }).distinct("emoji"),
    ]);

    io.to(`channel:${channelId}`).emit("channel:reactions_updated", {
      messageId,
      summary,
    });

    res.json({ messageId, summary, mine });
  } catch (e) {
    if (e?.code === 11000) {
      const [summary, mine] = await Promise.all([
        summarizeChannelReactions(messageId),
        ChannelMessageReaction.find({ messageId, userId }).distinct("emoji"),
      ]);
      io.to(`channel:${channelId}`).emit("channel:reactions_updated", {
        messageId,
        summary,
      });
      return res.json({ messageId, summary, mine });
    }
    console.error("toggleChannelReaction", e);
    res.status(500).json({ error: "Failed to toggle reaction" });
  }
}

export async function getChannelReactions(req, res) {
  const { channelId, messageId } = req.params;
  const userId = req.user._id;

  const channel = await Channel.findById(channelId);
  if (!channel) return res.status(404).json({ error: "Channel not found" });
  if (!channel.members.map(String).includes(String(userId))) {
    return res.status(403).json({ error: "Not a member of this channel" });
  }

  const [summary, mine] = await Promise.all([
    summarizeChannelReactions(messageId),
    ChannelMessageReaction.find({ messageId, userId }).distinct("emoji"),
  ]);
  res.json({ messageId, summary, mine });
}

export const updateChannelMeta = async (req, res) => {
  try {
    const { id } = req.params;
    if (!Types.ObjectId.isValid(id))
      return res.status(400).json({ error: "Invalid channel id" });

    const { name, description } = req.body;
    if (!name || !name.trim())
      return res.status(400).json({ error: "Name is required" });

    const ch = await Channel.findById(id);
    if (!ch) return res.status(404).json({ error: "Channel not found" });

    const me = String(req.user._id);
    const isOwner = String(ch.creatorId) === me;
    console.log(me);
    console.log(ch.creatorId);

    if (!isOwner) return res.status(403).json({ error: "Not allowed" });

    ch.name = name.trim();
    ch.description = (description ?? "").trim();
    await ch.save();

    const payload = {
      _id: ch._id,
      name: ch.name,
      description: ch.description,
      creatorId: ch.creatorId,
      members: ch.members,
      createdAt: ch.createdAt,
      updatedAt: ch.updatedAt,
    };

    res.status(200).json(payload);
  } catch (err) {
    console.log("Error in updateChannelMeta", err.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export async function listReactionsDetailed(req, res) {
  try {
    const { channelId, messageId } = req.params;
    if (
      !Types.ObjectId.isValid(channelId) ||
      !Types.ObjectId.isValid(messageId)
    ) {
      return res.status(400).json({ error: "Invalid ids" });
    }

    const channel = await Channel.findById(channelId).select("_id members");
    if (!channel) return res.status(404).json({ error: "Channel not found" });
    if (!channel.members.map(String).includes(String(req.user._id))) {
      return res.status(403).json({ error: "Not a member of this channel" });
    }

    const list = await ChannelMessageReaction.aggregate([
      { $match: { messageId: new Types.ObjectId(messageId) } },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: "$user" },
      {
        $project: {
          _id: 0,
          emoji: 1,
          createdAt: 1,
          userId: "$user._id",
          fullName: "$user.fullName",
          profilePic: "$user.profilePic",
        },
      },
      { $sort: { createdAt: -1 } },
    ]);

    res.json(list);
  } catch (e) {
    console.error("listReactionsDetailed", e);
    res.status(500).json({ error: "Internal Server Error" });
  }
}
