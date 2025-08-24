import { create } from "zustand";
import { axiosInstance } from "../lib/axios";
import toast from "react-hot-toast";
import { useAuthStore } from "./useAuthStore";

export const useChannelStore = create((set, get) => ({
  channels: [],
  selectedChannel: null,
  channelMessages: [],
  isChannelsLoading: false,
  isChannelMessagesLoading: false,

  getChannels: async () => {
    set({ isChannelsLoading: true });
    try {
      const res = await axiosInstance.get("/channels");
      set({ channels: res.data });
    } catch (e) {
      toast.error(e?.response?.data?.error || "Failed to load channels");
    } finally {
      set({ isChannelsLoading: false });
    }
  },

  createChannel: async ({ name, description }) => {
    try {
      const res = await axiosInstance.post("/channels", { name, description });
      set({ channels: [res.data, ...get().channels] });
      return res.data;
    } catch (e) {
      toast.error(e?.response?.data?.error || "Failed to create channel");
    }
  },

  setSelectedChannel: (channel) =>
    set({ selectedChannel: channel, channelMessages: [] }),

  getChannelMessages: async (channelId) => {
    set({ isChannelMessagesLoading: true });
    try {
      const res = await axiosInstance.get(`/channels/${channelId}/messages`);
      set({ channelMessages: res.data });
    } catch (e) {
      toast.error(
        e?.response?.data?.error || "Failed to load channel messages"
      );
    } finally {
      set({ isChannelMessagesLoading: false });
    }
  },

  sendChannelMessage: async (channelId, messageData) => {
    try {
      await axiosInstance.post(`/channels/${channelId}/messages`, messageData);
    } catch (e) {
      toast.error(e?.response?.data?.error || "Failed to send message");
    }
  },

  getChannelMessageReactions: async (channelId, messageId) => {
    try {
      const res = await axiosInstance.get(
        `/channels/${channelId}/messages/${messageId}/reactions`
      );
      set({
        channelMessages: get().channelMessages.map((m) =>
          m._id === messageId ? { ...m, reactions: res.data } : m
        ),
      });
    } catch (e) {
      toast.error(e?.response?.data?.error || "Failed to load reactions");
    }
  },

  toggleChannelReaction: async (channelId, messageId, emoji) => {
    set({
      channelMessages: get().channelMessages.map((m) => {
        if (m._id !== messageId) return m;

        const mine = new Set(m.reactions?.mine || []);
        const summary = [...(m.reactions?.summary || [])];

        if (mine.has(emoji)) {
          mine.delete(emoji);
          const i = summary.findIndex((s) => s.emoji === emoji);
          if (i !== -1) {
            const next = {
              ...summary[i],
              count: Math.max(0, summary[i].count - 1),
            };
            if (next.count === 0) summary.splice(i, 1);
            else summary[i] = next;
          }
        } else {
          mine.add(emoji);
          const i = summary.findIndex((s) => s.emoji === emoji);
          if (i !== -1)
            summary[i] = { ...summary[i], count: summary[i].count + 1 };
          else summary.push({ emoji, count: 1 });
        }

        return { ...m, reactions: { summary, mine: Array.from(mine) } };
      }),
    });

    try {
      const res = await axiosInstance.post(
        `/channels/${channelId}/messages/${messageId}/reactions/toggle`,
        { emoji }
      );
      set({
        channelMessages: get().channelMessages.map((m) =>
          m._id === messageId ? { ...m, reactions: res.data } : m
        ),
      });
    } catch (e) {
      try {
        const r = await axiosInstance.get(
          `/channels/${channelId}/messages/${messageId}/reactions`
        );
        set({
          channelMessages: get().channelMessages.map((m) =>
            m._id === messageId ? { ...m, reactions: r.data } : m
          ),
        });
      } catch (_) {}
      toast.error(e?.response?.data?.error || "Failed to toggle reaction");
    }
  },

  subscribeToChannelMessages: (channelId) => {
    const socket = useAuthStore.getState().socket;
    if (!socket || !channelId) return;

    socket.off("channel:newMessage");
    socket.off("channel:reactions_updated");

    socket.emit("channel:join", channelId);

    socket.on("channel:newMessage", (msg) => {
      if (msg.channelId !== channelId) return;
      const exists = get().channelMessages.some((m) => m._id === msg._id);
      if (!exists) set({ channelMessages: [...get().channelMessages, msg] });
    });

    socket.on("channel:reactions_updated", ({ messageId, summary }) => {
      set({
        channelMessages: get().channelMessages.map((m) => {
          if (m._id !== messageId) return m;
          const mine = m.reactions?.mine || [];
          return { ...m, reactions: { summary, mine } };
        }),
      });
    });
  },

  unsubscribeFromChannelMessages: (channelId) => {
    const socket = useAuthStore.getState().socket;
    if (!socket || !channelId) return;
    socket.off("channel:newMessage");
    socket.off("channel:reactions_updated");
    socket.emit("channel:leave", channelId);
  },

  getInvite: async (channelId) => {
    try {
      const res = await axiosInstance.get(`/channels/${channelId}/invite`);
      return res.data.joinToken;
    } catch (e) {
      toast.error(e?.response?.data?.error || "Failed to get invite link");
    }
  },

  regenerateInvite: async (channelId) => {
    try {
      const res = await axiosInstance.post(
        `/channels/${channelId}/invite/regenerate`
      );
      return res.data.joinToken;
    } catch (e) {
      toast.error(e?.response?.data?.error || "Failed to regenerate invite");
    }
  },

  getChannelMessageReactionsList: async (channelId, messageId) => {
    try {
      const res = await axiosInstance.get(
        `/channels/${channelId}/messages/${messageId}/reactions/list`
      );
      return res.data;
    } catch (e) {
      toast.error(e?.response?.data?.error || "Failed to load who reacted");
      return [];
    }
  },

  joinByToken: async (token) => {
    try {
      const res = await axiosInstance.post(`/channels/join/${token}`);
      const ch = res.data;
      const exists = get().channels.some((c) => c._id === ch._id);
      set({ channels: exists ? get().channels : [ch, ...get().channels] });
      set({ selectedChannel: ch, channelMessages: [] });
      return ch;
    } catch (e) {
      toast.error(e?.response?.data?.error || "Failed to join channel");
    }
  },
}));
