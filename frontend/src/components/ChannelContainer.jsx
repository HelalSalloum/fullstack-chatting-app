import {
  useEffect,
  useRef,
  useState,
  Fragment,
  useCallback,
  useMemo,
} from "react";
import { Pencil, Check, X } from "lucide-react";
import { useChannelStore } from "../store/useChannelStore";
import { useAuthStore } from "../store/useAuthStore";
import { useChatStore } from "../store/useChatStore";
import { formatMessageTime } from "../lib/utils";
import { axiosInstance } from "../lib/axios";
import "emoji-picker-element";
import MembersSidebar from "./MembersSidebar";
import MessageInput from "./MessageInput";
import { Link } from "react-router-dom";
import { ChannelSkeleton } from "./skeletons/ChannelSkeleton";

function WebComponentPicker({ onSelect }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handler = (e) => onSelect(e.detail.unicode);
    el.addEventListener("emoji-click", handler);
    return () => el.removeEventListener("emoji-click", handler);
  }, [onSelect]);

  return (
    <div className="shadow-xl rounded-2xl overflow-hidden ring-1 ring-base-300 bg-base-100">
      <emoji-picker
        ref={ref}
        style={{ width: 320, height: 360 }}
      ></emoji-picker>
    </div>
  );
}

function linkify(text) {
  const urlRe = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;
  return String(text || "")
    .split(urlRe)
    .map((part, i) => {
      if (/^(https?:\/\/|www\.)/i.test(part)) {
        const href = part.startsWith("http") ? part : "https://" + part;
        return (
          <a
            key={"u-" + i}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline break-all hover:opacity-90"
          >
            {part}
          </a>
        );
      }
      return <span key={"t-" + i}>{part}</span>;
    });
}

function getSenderIdAndAvatarFromMsg(m) {
  const s =
    m.sender ||
    (m.senderId && typeof m.senderId === "object" ? m.senderId : null) ||
    null;

  const id =
    (s && (s._id || s.id)) ||
    (typeof m.senderId === "string" ? m.senderId : null) ||
    null;

  const avatarFromMsg =
    (s &&
      (s.profilePic ||
        s.profile_picture ||
        s.avatar ||
        s.photoURL ||
        s.image)) ||
    m.senderProfilePic ||
    m.senderAvatar ||
    null;

  return { senderId: id ? String(id) : "", avatarFromMsg };
}

export default function ChannelContainer() {
  const {
    selectedChannel,
    channelMessages,
    isChannelMessagesLoading,
    getChannelMessages,
    sendChannelMessage,
    subscribeToChannelMessages,
    unsubscribeFromChannelMessages,
    getChannelMessageReactions,
    toggleChannelReaction,
    getInvite,

    updateChannelMeta,
    setSelectedChannel,
    getChannels,

    getChannelMessageReactionsList,
  } = useChannelStore();

  const { authUser, onlineUsers } = useAuthStore();
  const { users, getUsers } = useChatStore();

  const [text, setText] = useState("");
  const [openPickerFor, setOpenPickerFor] = useState(null);

  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [descInput, setDescInput] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEditing(false);
    setNameInput(selectedChannel?.name || "");
    setDescInput(selectedChannel?.description || "");
  }, [selectedChannel?._id]);

  const scrollerRef = useRef(null);
  const endRef = useRef(null);
  const lastMsgIdRef = useRef(null);
  const stickRef = useRef(true);

  const timersRef = useRef(new Map());
  const getLongPressHandlers = (id, ms) => ({
    onTouchStart: () => {
      const t = setTimeout(() => setOpenPickerFor(id), ms || 350);
      timersRef.current.set(id, t);
    },
    onTouchEnd: () => {
      const t = timersRef.current.get(id);
      if (t) clearTimeout(t);
      timersRef.current.delete(id);
    },
    onTouchMove: () => {
      const t = timersRef.current.get(id);
      if (t) clearTimeout(t);
      timersRef.current.delete(id);
    },
  });

  const onAvatarError = useCallback((e) => {
    const img = e.currentTarget;
    if (!img.dataset.fallbackApplied) {
      img.dataset.fallbackApplied = "1";
      img.src = "/avatar.png";
    }
  }, []);

  useEffect(() => {
    if (!users || users.length === 0) getUsers();
  }, [users && users.length, getUsers]);

  const userMap = useMemo(() => {
    const map = Object.create(null);
    (users || []).forEach((u) => {
      if (u && u._id) map[String(u._id)] = u;
    });
    return map;
  }, [users]);

  useEffect(() => {
    if (!selectedChannel || !selectedChannel._id) return;
    getChannelMessages(selectedChannel._id);
    subscribeToChannelMessages(selectedChannel._id);
    return () => unsubscribeFromChannelMessages(selectedChannel._id);
  }, [selectedChannel && selectedChannel._id]);

  useEffect(() => {
    if (!selectedChannel || !selectedChannel._id) return;
    channelMessages.forEach((m) => {
      if (!m.reactions) getChannelMessageReactions(selectedChannel._id, m._id);
    });
  }, [channelMessages]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const onScroll = () => {
      const nearBottom =
        el.scrollHeight - (el.scrollTop + el.clientHeight) < 80;
      stickRef.current = nearBottom;
    };
    const onInteract = () => {
      stickRef.current = false;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("wheel", onInteract, { passive: true });
    el.addEventListener("touchstart", onInteract, { passive: true });
    el.addEventListener("mousedown", onInteract);
    return () => {
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("wheel", onInteract);
      el.removeEventListener("touchstart", onInteract);
      el.removeEventListener("mousedown", onInteract);
    };
  }, []);

  useEffect(() => {
    const last =
      channelMessages[channelMessages.length - 1] &&
      channelMessages[channelMessages.length - 1]._id;
    const appended = last && last !== lastMsgIdRef.current;
    if (appended && stickRef.current) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    if (last) lastMsgIdRef.current = last;
  }, [channelMessages]);

  const myId = authUser && authUser._id ? String(authUser._id) : "";

  const ownerId = String(selectedChannel && selectedChannel.creatorId) || "";
  const isOwner = myId && ownerId && myId === ownerId;

  const resolveLeftAvatar = (m) => {
    const idAv = getSenderIdAndAvatarFromMsg(m);
    const senderId = idAv.senderId;
    const avatarFromMsg = idAv.avatarFromMsg;

    if (!senderId || senderId === myId) return null;
    if (avatarFromMsg) return avatarFromMsg;
    const u = userMap[senderId];
    if (u && u.profilePic) return u.profilePic;
    return "/avatar.png";
  };
  const resolveRightAvatar = () =>
    (authUser && authUser.profilePic) || "/avatar.png";

  const onSaveMeta = async (e) => {
    e?.preventDefault();
    if (!isOwner || !selectedChannel?._id) return;
    const payload = {
      name: nameInput.trim() || selectedChannel.name,
      description: (descInput ?? "").trim(),
    };
    setSaving(true);
    try {
      let updated = null;
      if (typeof updateChannelMeta === "function") {
        updated = await updateChannelMeta(selectedChannel._id, payload);
      } else {
        const r = await axiosInstance.put(
          `/channels/${selectedChannel._id}`,
          payload
        );
        updated = r.data;
      }

      const next =
        updated && updated._id ? updated : { ...selectedChannel, ...payload };
      if (typeof setSelectedChannel === "function") setSelectedChannel(next);
      if (typeof getChannels === "function") getChannels();
      setEditing(false);
    } catch (err) {
      console.error("update channel meta failed:", err);
    } finally {
      setSaving(false);
    }
  };

  const [openViewerFor, setOpenViewerFor] = useState(null);
  const [viewerItems, setViewerItems] = useState([]);
  const [viewerTab, setViewerTab] = useState("All");
  const [viewerSummary, setViewerSummary] = useState([]);

  const openReactionsViewer = async (m) => {
    if (!selectedChannel?._id) return;
    const detailed =
      (await getChannelMessageReactionsList?.(selectedChannel._id, m._id)) ||
      [];
    setViewerItems(detailed);
    setViewerSummary((m.reactions && m.reactions.summary) || []);
    setViewerTab("All");
    setOpenViewerFor(m._id);
  };

  const closeReactionsViewer = () => {
    setOpenViewerFor(null);
    setViewerItems([]);
    setViewerSummary([]);
  };

  if (!selectedChannel) return <div className="p-4">No channel selected</div>;
  if (isChannelMessagesLoading) return <ChannelSkeleton />;

  return (
    <div className="relative flex-1 flex flex-col">
      <div className="px-4 py-2 border-b border-base-300">
        {!editing ? (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-2xl">{selectedChannel.name}</h2>
              {isOwner && (
                <button
                  type="button"
                  className="btn btn-xs btn-ghost"
                  onClick={() => setEditing(true)}
                  title="Edit channel"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              )}
            </div>

            {isOwner && (
              <button
                className="btn btn-xs btn-ghost"
                onClick={async () => {
                  const token = await getInvite(selectedChannel._id);
                  if (!token) return;
                  const url = window.location.origin + "/join/" + token;
                  await navigator.clipboard.writeText(url);
                  alert("Invite link copied to clipboard!");
                }}
              >
                Copy invite link
              </button>
            )}
          </div>
        ) : (
          <form
            onSubmit={onSaveMeta}
            className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"
          >
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="form-control">
                <span className="label-text text-xs opacity-70">Name</span>
                <input
                  className="input input-sm input-bordered"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  maxLength={60}
                  disabled={saving}
                />
              </label>

              <label className="form-control">
                <span className="label-text text-xs opacity-70">
                  Description
                </span>
                <input
                  className="input input-sm input-bordered"
                  value={descInput}
                  onChange={(e) => setDescInput(e.target.value)}
                  maxLength={140}
                  disabled={saving}
                />
              </label>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setEditing(false);
                  setNameInput(selectedChannel?.name || "");
                  setDescInput(selectedChannel?.description || "");
                }}
                disabled={saving}
                title="Cancel"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
              <button
                type="submit"
                className={`btn btn-sm btn-primary ${saving ? "loading" : ""}`}
                disabled={saving}
                title="Save"
              >
                {!saving && <Check className="w-4 h-4" />}
                Save
              </button>
            </div>
          </form>
        )}

        {!editing && selectedChannel.description && (
          <p className="mt-1 text-xs text-base-content/70">
            {selectedChannel.description}
          </p>
        )}
      </div>

      <div ref={scrollerRef} className="flex-1 overflow-y-auto p-4 space-y-0.5">
        {channelMessages.map((m, idx) => {
          const idAv = getSenderIdAndAvatarFromMsg(m);
          const senderId = idAv.senderId;
          const mine =
            (senderId && senderId === myId) ||
            (typeof m.senderId === "string" && m.senderId === myId);

          const prev = channelMessages[idx - 1];
          const next = channelMessages[idx + 1];

          const prevSenderId = prev
            ? getSenderIdAndAvatarFromMsg(prev).senderId
            : "";
          const nextSenderId = next
            ? getSenderIdAndAvatarFromMsg(next).senderId
            : "";

          const groupedPrev =
            idx > 0 &&
            prevSenderId &&
            prevSenderId === senderId &&
            Math.abs(new Date(m.createdAt) - new Date(prev.createdAt)) < 120000;

          const groupedNext =
            !!next &&
            nextSenderId &&
            nextSenderId === senderId &&
            Math.abs(new Date(next.createdAt) - new Date(m.createdAt)) < 120000;

          const showAvatar = !groupedPrev;

          const newDay =
            !prev ||
            new Date(m.createdAt).toDateString() !==
              new Date((prev && prev.createdAt) || 0).toDateString();

          const mineSet = new Set((m.reactions && m.reactions.mine) || []);
          const summary = (m.reactions && m.reactions.summary) || [];

          const leftAvatar = !mine ? resolveLeftAvatar(m) : null;
          const rightAvatar = mine ? resolveRightAvatar() : null;

          return (
            <Fragment key={m._id}>
              {newDay && (
                <div className="divider my-2 text-xs opacity-60">
                  {new Date(m.createdAt).toLocaleDateString(undefined, {
                    weekday: "short",
                    day: "2-digit",
                    month: "short",
                  })}
                </div>
              )}

              <div
                className={
                  "grid grid-cols-[2.5rem,1fr,2.5rem] items-end gap-2 " +
                  (groupedPrev ? "mt-0.5" : "mt-3")
                }
                ref={idx === channelMessages.length - 1 ? endRef : null}
              >
                {!mine && showAvatar ? (
                  <div className="col-start-1 row-start-1 self-end">
                    <div className="avatar">
                      <div className="size-9 rounded-full border">
                        <Link key={m.senderId} to={`/users/${m.senderId}`}>
                          <img
                            src={leftAvatar || "/avatar.png"}
                            alt="avatar"
                            loading="lazy"
                            onError={onAvatarError}
                          />
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="col-start-1 row-start-1" />
                )}

                <div
                  className={[
                    "col-start-2 row-start-1",
                    mine ? "justify-self-end" : "justify-self-start",
                    "relative group overflow-visible",
                    "max-w-[min(80ch,78%)]",
                    groupedPrev ? "shadow-none" : "shadow",
                    "rounded-2xl px-3 py-2.5",
                    mine
                      ? "bg-primary text-primary-content"
                      : "bg-base-200 text-base-content",
                    groupedPrev ? "rounded-tl-md rounded-tr-md" : "",
                    groupedNext ? "rounded-bl-md rounded-br-md" : "",
                  ].join(" ")}
                  onClick={(e) => {
                    const isButton = e.target.closest("button");
                    if (isButton) return;
                    openReactionsViewer(m);
                  }}
                  {...getLongPressHandlers(m._id)}
                >
                  {m.image ? (
                    <img
                      src={m.image}
                      alt="attachment"
                      className="rounded-lg mb-2 max-w-[260px]"
                      loading="lazy"
                    />
                  ) : null}

                  {m.text ? (
                    <div
                      dir="auto"
                      className="whitespace-pre-wrap leading-relaxed [&>a]:underline [&>a]:break-all [&>a:hover]:opacity-90"
                    >
                      {linkify(m.text)}
                    </div>
                  ) : null}

                  <time
                    className={[
                      "mt-1.5 text-[10px] whitespace-nowrap block",
                      mine
                        ? "text-primary-content/70 self-end"
                        : "text-base-content/70 self-start",
                    ].join(" ")}
                  >
                    {formatMessageTime(m.createdAt)}
                  </time>

                  <div
                    className={[
                      "absolute -top-3 z-20 hidden group-hover:flex items-center gap-1",
                      mine ? "right-2" : "left-2",
                      "bg-base-100/90 backdrop-blur rounded-full shadow-md ring-1 ring-base-300 px-1.5 py-1",
                    ].join(" ")}
                  >
                    {["👍", "❤️", "😂", "😮", "😢"].map((e) => (
                      <button
                        key={e}
                        onClick={() =>
                          toggleChannelReaction(selectedChannel._id, m._id, e)
                        }
                        className="h-7 w-7 flex items-center justify-center rounded-full hover:bg-base-200"
                        aria-label={"React " + e}
                      >
                        <span className="text-lg leading-none">{e}</span>
                      </button>
                    ))}
                    <button
                      onClick={() =>
                        setOpenPickerFor(openPickerFor === m._id ? null : m._id)
                      }
                      className="h-7 w-7 flex items-center justify-center rounded-full border border-base-300 hover:bg-base-200"
                      aria-label="More emojis"
                    >
                      +
                    </button>
                  </div>

                  {openPickerFor === m._id ? (
                    <div
                      className={[
                        "absolute z-30 max-w-[calc(100vw-2rem)]",
                        mine ? "right-0" : "left-0",
                        "top-full mt-2 md:top-auto md:bottom-full md:mb-2",
                      ].join(" ")}
                    >
                      <WebComponentPicker
                        onSelect={(emoji) => {
                          toggleChannelReaction(
                            selectedChannel._id,
                            m._id,
                            emoji
                          );
                          setOpenPickerFor(null);
                        }}
                      />
                    </div>
                  ) : null}
                </div>

                {mine && showAvatar ? (
                  <div className="col-start-3 row-start-1 justify-self-end self-end">
                    <div className="avatar">
                      <div className="size-9 rounded-full border">
                        <img
                          src={resolveRightAvatar()}
                          alt="me"
                          loading="lazy"
                          onError={onAvatarError}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="col-start-3 row-start-1" />
                )}

                {summary.length > 0 ? (
                  <div
                    className={
                      "col-start-2 row-start-2 mt-1 pt-0.5 " +
                      (mine ? "justify-self-end" : "justify-self-start")
                    }
                  >
                    <div className="flex flex-wrap gap-1">
                      {summary.map((s) => {
                        const emoji = s.emoji;
                        const count = s.count;
                        const iReacted = mineSet.has(emoji);
                        return (
                          <button
                            key={emoji}
                            onClick={() =>
                              toggleChannelReaction(
                                selectedChannel._id,
                                m._id,
                                emoji
                              )
                            }
                            className={
                              "px-2 py-0.5 rounded-full text-xs border transition leading-none " +
                              (iReacted
                                ? "bg-primary/10 border-primary/30 text-primary"
                                : "bg-base-200 border-base-300 text-base-content/80 hover:bg-base-300")
                            }
                            aria-label={"Toggle " + emoji}
                          >
                            <span className="mr-1">{emoji}</span>
                            <span className="tabular-nums">{count}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            </Fragment>
          );
        })}
      </div>

      <MessageInput
        onSend={(payload) =>
          selectedChannel?._id
            ? sendChannelMessage(selectedChannel._id, payload)
            : Promise.resolve()
        }
      />

      <div className="hidden min-[1800px]:inline">
        <MembersSidebar
          channelId={selectedChannel?._id}
          onlineUsers={onlineUsers}
        />
      </div>

      {openViewerFor && (
        <div
          className="fixed inset-0 z-50"
          aria-modal="true"
          role="dialog"
          onClick={closeReactionsViewer}
        >
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm"></div>

          <div
            className="absolute inset-x-4 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 top-16 sm:top-24
                       w-auto sm:w-[460px] bg-base-100 text-base-content rounded-2xl shadow-2xl
                       ring-1 ring-base-300 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-base-300 flex items-center justify-between">
              <h3 className="font-semibold">Reactions</h3>
              <button className="btn btn-xs" onClick={closeReactionsViewer}>
                Close
              </button>
            </div>

            <div className="px-3 py-2 border-b border-base-300 flex flex-wrap gap-1.5">
              <button
                className={`px-2.5 h-8 rounded-full text-sm border
                ${
                  viewerTab === "All"
                    ? "bg-primary/10 border-primary/30 text-primary"
                    : "bg-base-200 border-base-300 hover:bg-base-300"
                }`}
                onClick={() => setViewerTab("All")}
              >
                All
              </button>
              {viewerSummary.map((s) => (
                <button
                  key={s.emoji}
                  className={`px-2.5 h-8 rounded-full text-sm border flex items-center gap-1
                  ${
                    viewerTab === s.emoji
                      ? "bg-primary/10 border-primary/30 text-primary"
                      : "bg-base-200 border-base-300 hover:bg-base-300"
                  }`}
                  onClick={() => setViewerTab(s.emoji)}
                >
                  <span className="text-base leading-none">{s.emoji}</span>
                  <span className="tabular-nums">{s.count}</span>
                </button>
              ))}
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-2">
              {viewerItems
                .filter((it) => viewerTab === "All" || it.emoji === viewerTab)
                .map((it, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 px-2 py-2 rounded-lg hover:bg-base-200"
                  >
                    <div className="flex items-center gap-3">
                      <div className="avatar">
                        <div className="size-9 rounded-full border">
                          <img
                            src={it.profilePic || "/avatar.png"}
                            alt={it.fullName || "user"}
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (!img.dataset.fallbackApplied) {
                                img.dataset.fallbackApplied = "1";
                                img.src = "/avatar.png";
                              }
                            }}
                          />
                        </div>
                      </div>
                      <div className="leading-tight">
                        <div className="font-medium text-sm">
                          {it.fullName || "Unknown"}
                        </div>
                      </div>
                    </div>
                    <div className="text-xl">{it.emoji}</div>
                  </div>
                ))}

              {viewerItems.filter(
                (it) => viewerTab === "All" || it.emoji === viewerTab
              ).length === 0 && (
                <div className="p-4 text-sm text-base-content/70">
                  No reactions yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
