import { useEffect, useState, useMemo } from "react";
import { useChatStore } from "../store/useChatStore";
import { useChannelStore } from "../store/useChannelStore";
import { useAuthStore } from "../store/useAuthStore";
import SidebarSkeleton from "./skeletons/SidebarSkeleton";
import { Users, Hash, Plus } from "lucide-react";
import { axiosInstance } from "../lib/axios";

export default function Sidebar() {
  const { getUsers, users, selectedUser, setSelectedUser, isUsersLoading } =
    useChatStore();
  const { onlineUsers } = useAuthStore();

  const {
    channels,
    selectedChannel,
    setSelectedChannel,
    getChannels,
    isChannelsLoading,
    createChannel,
  } = useChannelStore();

  const [showOnlineOnly, setShowOnlineOnly] = useState(false);
  const [view, setView] = useState("contacts");
  const [showCreate, setShowCreate] = useState(false);
  const [cName, setCName] = useState("");
  const [cDesc, setCDesc] = useState("");

  const [lastTsMap, setLastTsMap] = useState({});

  useEffect(() => {
    getUsers();
  }, [getUsers]);

  useEffect(() => {
    if (view === "channels" && channels.length === 0) getChannels();
  }, [view, channels.length, getChannels]);

  useEffect(() => {
    if (!users?.length) return;

    let cancelled = false;
    const missing = users.filter((u) => lastTsMap[u._id] === undefined);
    if (missing.length === 0) return;

    (async () => {
      const results = await Promise.allSettled(
        missing.map(async (u) => {
          try {
            const r = await axiosInstance.get(
              `/messages/${u._id}?limit=1&order=desc`
            );
            let ts = null;

            if (Array.isArray(r.data) && r.data.length) {
              if (r.data.length === 1) ts = r.data[0].createdAt;
              const max = r.data.reduce(
                (acc, m) => Math.max(acc, new Date(m.createdAt).getTime() || 0),
                0
              );
              if (!ts && max) ts = new Date(max).toISOString();
            } else if (r.data?.createdAt) {
              ts = r.data.createdAt;
            }

            const epoch =
              ts != null ? new Date(ts).getTime() : Number.NEGATIVE_INFINITY;

            return [u._id, epoch];
          } catch {
            return [u._id, Number.NEGATIVE_INFINITY];
          }
        })
      );

      if (cancelled) return;
      const patch = {};
      for (const res of results) {
        if (res.status === "fulfilled") {
          const [id, ts] = res.value;
          patch[id] = ts;
        }
      }
      setLastTsMap((prev) => ({ ...prev, ...patch }));
    })();

    return () => {
      cancelled = true;
    };
  }, [users, lastTsMap]);

  const filteredUsers = useMemo(
    () =>
      showOnlineOnly ? users.filter((u) => onlineUsers.includes(u._id)) : users,
    [users, showOnlineOnly, onlineUsers]
  );

  const sortedUsers = useMemo(() => {
    const arr = [...filteredUsers];
    arr.sort((a, b) => {
      const ta =
        (a.lastMessageAt && new Date(a.lastMessageAt).getTime()) ??
        lastTsMap[a._id] ??
        Number.NEGATIVE_INFINITY;
      const tb =
        (b.lastMessageAt && new Date(b.lastMessageAt).getTime()) ??
        lastTsMap[b._id] ??
        Number.NEGATIVE_INFINITY;

      if (tb !== ta) return tb - ta;
      return (a.fullName || "").localeCompare(b.fullName || "");
    });
    return arr;
  }, [filteredUsers, lastTsMap]);

  if (isUsersLoading && view === "contacts") return <SidebarSkeleton />;
  if (isChannelsLoading && view === "channels") return <SidebarSkeleton />;

  const onCreateChannel = async (e) => {
    e.preventDefault();
    if (!cName.trim()) return;
    const chan = await createChannel({
      name: cName.trim(),
      description: cDesc.trim(),
    });
    if (chan?._id) {
      setShowCreate(false);
      setCName("");
      setCDesc("");
      setSelectedUser(null);
      setSelectedChannel(chan);
      setView("channels");
    }
  };

  return (
    <aside className="h-full w-20 lg:w-72 border-r border-base-300 flex flex-col transition-all duration-200 overflow-x-hidden">
      <div className="border-b border-base-300 w-full p-1 lg:p-3">
        <div className="flex items-center">
          <div className="flex items-center gap-1 bg-base-300/40 rounded-xl p-1 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                setView("contacts");
                setSelectedChannel(null);
              }}
              className={`btn btn-xs md:btn-sm rounded-lg !px-2 min-h-0 h-8 ${
                view === "contacts" ? "btn-primary" : "btn-ghost"
              }`}
              title="Contacts"
            >
              <Users className="size-4 lg:size-5" />
              <span className="hidden lg:inline ml-1">Contacts</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setView("channels");
                setSelectedUser(null);
                if (channels.length === 0) getChannels();
              }}
              className={`btn btn-xs md:btn-sm rounded-lg !px-2 min-h-0 h-8 ${
                view === "channels" ? "btn-primary" : "btn-ghost"
              }`}
              title="Channels"
            >
              <Hash className="size-4 lg:size-5" />
              <span className="hidden lg:inline ml-1">Channels</span>
            </button>
          </div>
        </div>

        {view === "contacts" && (
          <div className="mt-3 hidden lg:flex items-center gap-2">
            <label className="cursor-pointer flex items-center gap-2">
              <input
                type="checkbox"
                checked={showOnlineOnly}
                onChange={(e) => setShowOnlineOnly(e.target.checked)}
                className="checkbox checkbox-sm"
              />
              <span className="text-sm">Show online only</span>
            </label>
            <span className="text-xs text-base-content/60">
              ({Math.max(onlineUsers.length - 1, 0)} online)
            </span>
          </div>
        )}
      </div>

      {view === "channels" && (
        <div className="px-3 py-2 border-b border-base-300 hidden lg:flex justify-end">
          <button
            type="button"
            className="btn btn-xs md:btn-sm btn-primary"
            onClick={() => setShowCreate(true)}
          >
            <Plus className="h-4 w-4" />
            <span className="hidden md:inline ml-1">Create</span>
          </button>
        </div>
      )}

      <div className="overflow-y-auto w-full py-3">
        {view === "contacts" &&
          (sortedUsers.length ? (
            sortedUsers.map((user) => {
              const isOnline = onlineUsers.includes(user._id);
              return (
                <button
                  key={user._id}
                  onClick={() => {
                    setSelectedChannel(null);
                    setSelectedUser(user);
                  }}
                  className={`w-full p-3 flex items-center gap-3 hover:bg-base-300 transition-colors ${
                    selectedUser?._id === user._id
                      ? "bg-base-300 ring-1 ring-base-300"
                      : ""
                  }`}
                >
                  <div className="relative mx-auto lg:mx-0">
                    <img
                      src={user.profilePic || "/avatar.png"}
                      alt={user.name}
                      className="size-12 object-cover rounded-full"
                    />
                    {isOnline && (
                      <span className="absolute bottom-0 right-0 size-3 bg-success rounded-full ring-2 ring-base-100" />
                    )}
                  </div>

                  <div className="hidden lg:block text-left min-w-0">
                    <div className="font-medium truncate">{user.fullName}</div>
                    <div className="text-sm text-base-content/60">
                      {isOnline ? "Online" : "Offline"}
                    </div>
                  </div>
                </button>
              );
            })
          ) : (
            <div className="text-center text-base-content/60 py-4">
              No users
            </div>
          ))}

        {view === "channels" &&
          (channels.length ? (
            channels.map((c) => (
              <button
                key={c._id}
                onClick={() => {
                  setSelectedUser(null);
                  setSelectedChannel(c);
                }}
                className={`w-full p-3 flex items-center gap-3 hover:bg-base-300 transition-colors ${
                  selectedChannel?._id === c._id
                    ? "bg-base-300 ring-1 ring-base-300"
                    : ""
                }`}
              >
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                  <Hash className="size-5" />
                </div>
                <div className="hidden lg:block text-left min-w-0">
                  <div className="font-medium truncate"># {c.name}</div>
                  {c.description && (
                    <div className="text-sm text-base-content/60 truncate">
                      {c.description}
                    </div>
                  )}
                </div>
              </button>
            ))
          ) : (
            <div className="text-center text-base-content/60 py-4">
              No channels yet
            </div>
          ))}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4">
          <div className="bg-base-100 rounded-xl shadow-xl w-full max-w-md p-4 border border-base-300">
            <h3 className="font-semibold mb-3">Create Channel</h3>
            <form onSubmit={onCreateChannel} className="space-y-3">
              <input
                className="input input-bordered w-full"
                placeholder="Channel name"
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                autoFocus
              />
              <input
                className="input input-bordered w-full"
                placeholder="Description (optional)"
                value={cDesc}
                onChange={(e) => setCDesc(e.target.value)}
              />
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setShowCreate(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </aside>
  );
}
