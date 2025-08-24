import { create } from "zustand";
import toast from "react-hot-toast";
import { axiosInstance } from "../lib/axios";
import { useAuthStore } from "./useAuthStore";

export const useChatStore = create((set, get) => ({
  messages: [],
  users: [],
  selectedUser: null,
  isUsersLoading: false,
  isMessagesLoading: false,

  getUsers: async () => {
    set({ isUsersLoading: true });
    try {
      const res = await axiosInstance.get("/messages/users");
      set({ users: res.data });
    } catch (error) {
      toast.error(error.response.data.message);
    } finally {
      set({ isUsersLoading: false });
    }
  },

  getMessages: async (userId) => {
    set({ isMessagesLoading: true });
    try {
      const res = await axiosInstance.get(`/messages/${userId}`);
      set({ messages: res.data });
    } catch (error) {
      toast.error(error.response.data.message);
    } finally {
      set({ isMessagesLoading: false });
    }
  },
  sendMessage: async (messageData) => {
    const { selectedUser, messages } = get();
    try {
      const res = await axiosInstance.post(
        `/messages/send/${selectedUser._id}`,
        messageData
      );
      set({ messages: [...messages, res.data] });
    } catch (error) {
      toast.error(error.response.data.message);
    }
  },

  subscribeToMessages: () => {
    const { selectedUser } = get();
    if (!selectedUser) return;

    const socket = useAuthStore.getState().socket;

    socket.on("newMessage", (newMessage) => {
      const isMessageSentFromSelectedUser =
        newMessage.senderId === selectedUser._id;
      if (!isMessageSentFromSelectedUser) return;

      set({
        messages: [...get().messages, newMessage],
      });
    });
  },

  unsubscribeFromMessages: () => {
    const socket = useAuthStore.getState().socket;
    socket.off("newMessage");
  },

  setSelectedUser: (selectedUser) => set({ selectedUser }),

  getMessageReactions: async (messageId) => {
    try {
      const res = await axiosInstance.get(`/messages/${messageId}/reactions`);
      set({
        messages: get().messages.map((m) =>
          m._id === messageId ? { ...m, reactions: res.data } : m
        ),
      });
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to load reactions");
    }
  },

  toggleReaction: async (messageId, emoji) => {
    set({
      messages: get().messages.map((m) => {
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
        `/messages/${messageId}/reactions/toggle`,
        { emoji }
      );
      set({
        messages: get().messages.map((m) =>
          m._id === messageId ? { ...m, reactions: res.data } : m
        ),
      });
    } catch (error) {
      try {
        const r = await axiosInstance.get(`/messages/${messageId}/reactions`);
        set({
          messages: get().messages.map((m) =>
            m._id === messageId ? { ...m, reactions: r.data } : m
          ),
        });
      } catch (_) {}
      toast.error(
        error?.response?.data?.message || "Failed to toggle reaction"
      );
    }
  },

  subscribeToReactions: () => {
    const socket = useAuthStore.getState().socket;
    if (!socket) return;

    socket.on("reactions_updated", ({ messageId, summary }) => {
      set({
        messages: get().messages.map((m) => {
          if (m._id !== messageId) return m;
          const mine = m.reactions?.mine || [];
          return { ...m, reactions: { summary, mine } };
        }),
      });
    });
  },

  unsubscribeFromReactions: () => {
    const socket = useAuthStore.getState().socket;
    if (!socket) return;
    socket.off("reactions_updated");
  },
}));
