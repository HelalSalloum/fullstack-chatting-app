import { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { axiosInstance } from "../lib/axios";
import { Mail, User as UserIcon, ArrowLeft } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";

function isValidDate(d) {
  return d instanceof Date && !isNaN(d.getTime());
}

function timeAgoSafe(input) {
  if (!input) return "a while ago";
  const d = new Date(input);
  if (!isValidDate(d)) return "a while ago";
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const dd = Math.floor(h / 24);
  return `${dd}d ago`;
}

const toIdString = (v) => {
  try {
    if (!v) return "";
    if (typeof v === "string") return v;
    if (typeof v === "object") {
      if (v._id) return String(v._id);
      if (typeof v.toString === "function") return String(v.toString());
    }
    return String(v);
  } catch {
    return "";
  }
};

export default function UserProfilePage() {
  const { id } = useParams();
  const [u, setU] = useState(null);
  const [loading, setLoading] = useState(true);

  const rawOnline = useAuthStore((s) => s.onlineUsers || []);
  const onlineIds = useMemo(() => rawOnline.map(toIdString), [rawOnline]);

  const isOnline = useMemo(() => {
    const me = toIdString(id);
    return !!me && onlineIds.includes(me);
  }, [onlineIds, id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const r = await axiosInstance.get(`/auth/${id}/public`, {
          headers: { "Cache-Control": "no-store" },
        });
        if (!cancelled) setU(r?.data ?? null);
      } catch {
        if (!cancelled) setU(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="h-screen pt-20">
        <div className="max-w-2xl mx-auto p-4">
          <div className="bg-base-300 rounded-xl p-6 animate-pulse space-y-6">
            <div className="h-6 w-40 bg-base-200 rounded" />
            <div className="flex items-center gap-4">
              <div className="size-24 rounded-full bg-base-200" />
              <div className="flex-1 space-y-3">
                <div className="h-4 w-1/2 bg-base-200 rounded" />
                <div className="h-3 w-1/3 bg-base-200 rounded" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!u) {
    return (
      <div className="h-screen pt-20">
        <div className="max-w-2xl mx-auto p-4">
          <div className="bg-base-300 rounded-xl p-6">
            <p>User not found.</p>
            <Link to="/" className="btn btn-sm mt-4">
              <ArrowLeft size={16} /> Back
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const createdAtStr =
    (u.createdAt && String(u.createdAt).split("T")[0]) || "-";

  return (
    <div className="h-screen pt-20">
      <div className="max-w-2xl mx-auto p-4 py-8">
        <div className="bg-base-300 rounded-xl p-6 space-y-8">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-semibold">Profile</h1>
            <Link to={-1} className="btn btn-sm">
              <ArrowLeft size={16} /> Back
            </Link>
          </div>

          <div className="flex flex-col items-center gap-4">
            <div className="relative">
              <img
                src={u.profilePic || "/avatar.png"}
                alt={u.fullName || "user"}
                className="size-32 rounded-full object-cover border-4"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = "/avatar.png";
                }}
              />
              <span
                className={`absolute right-1 bottom-1 size-3 rounded-full ring-2 ring-base-300 ${
                  isOnline ? "bg-success" : "bg-base-300"
                }`}
                title={isOnline ? "Online" : "Offline"}
              />
            </div>

            <div className="text-center">
              <h2 className="text-xl font-semibold">{u.fullName || "User"}</h2>
              {u.email && (
                <div className="mt-1 text-sm flex items-center justify-center gap-2 opacity-80">
                  <Mail size={14} /> {u.email}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-base-200 rounded-lg p-4 border">
              <div className="text-sm opacity-70 flex items-center gap-2">
                <UserIcon size={14} /> Member Since
              </div>
              <div className="mt-1 font-medium">{createdAtStr}</div>
            </div>

            <div className="bg-base-200 rounded-lg p-4 border">
              <div className="text-sm opacity-70">Last Seen</div>
              <div className="mt-1 font-medium">
                {isOnline ? "Online" : timeAgoSafe(u.lastSeen)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
