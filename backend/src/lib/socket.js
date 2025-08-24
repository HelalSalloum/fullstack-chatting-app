import { Server } from "socket.io";
import http from "http";
import express from "express";
import User from "../models/user.model.js";

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: ["http://localhost:5173"],
  },
});

const userSocketMap = new Map();

export function getReceiverSocketId(userId) {
  const set = userSocketMap.get(userId);
  return set ? [...set][0] : null;
}

function broadcastOnline() {
  io.emit("getOnlineUsers", Array.from(userSocketMap.keys()));
}

io.on("connection", async (socket) => {
  console.log("A user connected", socket.id);

  const userId = socket.handshake.query.userId;
  if (userId) {
    if (!userSocketMap.has(userId)) {
      userSocketMap.set(userId, new Set());
    }
    userSocketMap.get(userId).add(socket.id);

    await User.markSeenNow(userId).catch(() => {});
  }

  broadcastOnline();

  socket.on("channel:join", (channelId) => {
    if (!channelId) return;
    socket.join(`channel:${channelId}`);
  });

  socket.on("channel:leave", (channelId) => {
    if (!channelId) return;
    socket.leave(`channel:${channelId}`);
  });

  socket.on("disconnect", async () => {
    console.log("A user disconnected", socket.id);

    if (userId && userSocketMap.has(userId)) {
      const set = userSocketMap.get(userId);
      set.delete(socket.id);
      if (set.size === 0) {
        userSocketMap.delete(userId);
        await User.markSeenNow(userId).catch(() => {});
      }
    }

    broadcastOnline();
  });
});

export { io, app, server };
