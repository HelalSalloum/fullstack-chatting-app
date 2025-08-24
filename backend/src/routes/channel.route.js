import { Router } from "express";
import {
  createChannel,
  listMyChannels,
  getChannel,
  updateChannel,
  getChannelByToken,
  joinByToken,
  listChannelMessages,
  sendChannelMessage,
  toggleChannelReaction,
  getChannelReactions,
  regenerateInvite,
  getInvite,
  getChannelMembers,
  updateChannelMeta,
  listReactionsDetailed,
} from "../controllers/channel.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";

const router = Router();
router.put("/:id", protectRoute, updateChannelMeta);
router.get(
  "/:channelId/messages/:messageId/reactions/list",
  protectRoute,
  listReactionsDetailed
);

router.get("/:id/members", protectRoute, getChannelMembers);

router.post(
  "/:channelId/messages/:messageId/reactions/toggle",
  protectRoute,
  toggleChannelReaction
);
router.get(
  "/:channelId/messages/:messageId/reactions",
  protectRoute,
  getChannelReactions
);

router.post("/:id/invite/regenerate", protectRoute, regenerateInvite);
router.get("/:id/invite", protectRoute, getInvite);
router.post("/join/:token", protectRoute, joinByToken);

router.post("/", protectRoute, createChannel);
router.get("/", protectRoute, listMyChannels);
router.get("/:id", protectRoute, getChannel);
router.patch("/:id", protectRoute, updateChannel);
router.get("/join/:token", protectRoute, getChannelByToken);
router.post("/join/:token", protectRoute, joinByToken);

router.get("/:id/messages", protectRoute, listChannelMessages);
router.post("/:id/messages", protectRoute, sendChannelMessage);

export default router;
