import { useEffect, useMemo, useState } from "react";
import { useAuthStore } from "../store/useAuthStore";
import { axiosInstance } from "../lib/axios";

function formatLastSeen(ts) {
  if (!ts) return "Never";
  const d = new Date(ts);
  return d.toLocaleString([], {
    hour: "2-digit",
    minute: "2-digit",
    month: "short",
    day: "2-digit",
  });
}

export default function ChannelMembersPanel({ channelId }) {
  const { onlineUsers } = useAuthStore();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      if (!channelId) return;
      setLoading(true);
      try {
        const res = await axiosInstance.get(`/channels/${channelId}/members`);
        if (!cancelled) setMembers(Array.isArray(res.data) ? res.data : []);
      } catch (e) {
        if (!cancelled) setMembers([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    run();
    return () => {
      cancelled = true;
    };
  }, [channelId]);

  const sorted = useMemo(() => {
    const now = Date.now();
    return [...members].sort((a, b) => {
      const aOnline = onlineUsers.includes(a._id);
      const bOnline = onlineUsers.includes(b._id);
      const aScore = aOnline
        ? now
        : a.lastSeen
        ? new Date(a.lastSeen).getTime()
        : -Infinity;
      const bScore = bOnline
        ? now
        : b.lastSeen
        ? new Date(b.lastSeen).getTime()
        : -Infinity;
      if (bScore !== aScore) return bScore - aScore;
      return (a.fullName || "").localeCompare(b.fullName || "");
    });
  }, [members, onlineUsers]);

  return (
    <aside className="hidden lg:flex w-72 shrink-0 border-l border-base-300 flex-col">
      <div className="border-b border-base-300 p-3">
        <div className="font-semibold">Members</div>
        <div className="text-xs opacity-60">{members.length} total</div>
      </div>

      <div className="overflow-y-auto py-2">
        {loading ? (
          <div className="p-3 text-sm opacity-60">Loading…</div>
        ) : sorted.length ? (
          sorted.map((m) => {
            const online = onlineUsers.includes(m._id);
            return (
              <div
                key={m._id}
                className="w-full p-3 flex items-center gap-3 hover:bg-base-300 transition-colors"
              >
                <div className="relative">
                  <img
                    src={m.profilePic || "/avatar.png"}
                    alt={m.fullName}
                    className="size-10 object-cover rounded-full"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.fallbackApplied) {
                        img.dataset.fallbackApplied = "1";
                        img.src = "/avatar.png";
                      }
                    }}
                  />
                  {online && (
                    <span className="absolute bottom-0 right-0 size-3 bg-success rounded-full ring-2 ring-base-100" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="font-medium truncate">{m.fullName}</div>
                  <div className="text-xs text-base-content/60">
                    {online
                      ? "Online"
                      : `Last seen ${formatLastSeen(m.lastSeen)}`}
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="p-3 text-sm opacity-60">No members</div>
        )}
      </div>
    </aside>
  );
}
