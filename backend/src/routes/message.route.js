import express from "express";
import { protectRoute } from "../middleware/auth.middleware.js";
import {
  getUsersForSidebar,
  getMessages,
  sendMessage,
  toggleReaction,
  getReactions,
} from "../controllers/message.controller.js";

const router = express.Router();

router.post("/:id/reactions/toggle", protectRoute, toggleReaction);
router.get("/:id/reactions", protectRoute, getReactions);

router.get("/users", protectRoute, getUsersForSidebar);
router.get("/:id", protectRoute, getMessages);
router.post("/send/:id", protectRoute, sendMessage);
export default router;
