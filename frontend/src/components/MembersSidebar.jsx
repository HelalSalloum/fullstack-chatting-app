import { useCallback, useEffect, useMemo, useState } from "react";
import { axiosInstance } from "../lib/axios";
import { Link, Navigate } from "react-router-dom";

function timeAgo(date) {
  if (!date) return "a while ago";
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return `within a minute`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export default function MembersSidebar({ channelId, onlineUsers }) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const [showOnlineOnly, setShowOnlineOnly] = useState(false);

  const onAvatarError = useCallback((e) => {
    const img = e.currentTarget;
    if (!img.dataset.fallbackApplied) {
      img.dataset.fallbackApplied = "1";
      img.src = "/avatar.png";
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!channelId) {
        setMembers([]);
        return;
      }
      setLoading(true);
      try {
        const res = await axiosInstance.get(`/channels/${channelId}/members`);
        if (!cancelled) setMembers(Array.isArray(res.data) ? res.data : []);
      } catch (_) {
        if (!cancelled) setMembers([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [channelId]);

  const filtered = useMemo(() => {
    const now = Date.now();
    let arr = [...members];

    if (q.trim()) {
      const qq = q.trim().toLowerCase();
      arr = arr.filter(
        (m) =>
          (m.fullName && m.fullName.toLowerCase().includes(qq)) ||
          (m.email && m.email.toLowerCase().includes(qq))
      );
    }
    if (showOnlineOnly) arr = arr.filter((m) => onlineUsers.includes(m._id));

    arr.sort((a, b) => {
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

    return arr;
  }, [members, q, showOnlineOnly, onlineUsers]);

  if (!channelId) return null;

  return (
    <aside
      className="
        fixed right-0 top-16 bottom-0 z-30
        w-80 bg-base-100 border-l border-base-300 shadow-2xl
        hidden xl:flex flex-col
      "
    >
      <div className="sticky top-0 z-10 bg-base-100 border-b border-base-300 p-3">
        <div className="flex items-center justify-between">
          <div className="font-semibold">Members</div>
          <span className="badge badge-outline text-xs">
            {members.filter((m) => onlineUsers.includes(m._id)).length} /{" "}
            {members.length}
          </span>
        </div>
        <div className="mt-2 flex gap-2">
          <input
            className="input input-sm input-bordered w-full"
            placeholder="Search members"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <label className="flex items-center gap-2 text-xs px-2 py-1 rounded-md border border-base-300">
            <input
              type="checkbox"
              className="toggle toggle-xs"
              checked={showOnlineOnly}
              onChange={(e) => setShowOnlineOnly(e.target.checked)}
            />
            Online
          </label>
        </div>
      </div>

      <div className="overflow-y-auto p-2 space-y-2">
        {loading ? (
          <div className="space-y-2">
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-3 p-2 rounded-lg border border-base-300 animate-pulse"
              >
                <div className="size-10 rounded-full bg-base-300" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-1/2 bg-base-300 rounded" />
                  <div className="h-2 w-1/3 bg-base-300 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length ? (
          filtered.map((m) => {
            const online = onlineUsers.includes(m._id);
            return (
              <Link
                key={m._id}
                to={`/users/${m._id}`}
                className="w-full flex items-center gap-3 p-2 rounded-lg border border-base-300 hover:bg-base-200/50 transition"
              >
                <div className="relative">
                  <img
                    src={m.profilePic || "/avatar.png"}
                    alt={m.fullName}
                    className="size-10 rounded-full object-cover ring-2 ring-base-200"
                    onError={onAvatarError}
                  />
                  <span
                    className={
                      "absolute -bottom-0.5 -right-0.5 size-3 rounded-full ring-2 ring-base-100 " +
                      (online ? "bg-success" : "bg-base-300")
                    }
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium truncate">{m.fullName}</span>
                    <span className="text-[11px] opacity-60">
                      {online ? "Online" : timeAgo(m.lastSeen)}
                    </span>
                  </div>
                  {m.email ? (
                    <div className="text-xs text-base-content/60 truncate">
                      {m.email}
                    </div>
                  ) : null}
                </div>
              </Link>
            );
          })
        ) : (
          <div className="p-3 text-sm opacity-60">No members</div>
        )}
      </div>
    </aside>
  );
}
