import { useEffect, useRef, useState, Fragment } from "react";
import { useChatStore } from "../store/useChatStore";
import { useAuthStore } from "../store/useAuthStore";
import ChatHeader from "./ChatHeader";
import MessageInput from "./MessageInput";
import MessageSkeleton from "./skeletons/MessageSkeleton";
import { formatMessageTime } from "../lib/utils";
import "emoji-picker-element";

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

function linkify(text = "") {
  const urlRe = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;
  return String(text)
    .split(urlRe)
    .map((part, i) => {
      if (/^(https?:\/\/|www\.)/i.test(part)) {
        const href = part.startsWith("http") ? part : `https://${part}`;
        return (
          <a
            key={`u-${i}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-secondary-content underline hover:text-primary-focus break-all"
          >
            {part}
          </a>
        );
      }
      return <span key={`t-${i}`}>{part}</span>;
    });
}

export default function ChatContainer() {
  const {
    messages,
    getMessages,
    isMessagesLoading,
    selectedUser,
    subscribeToMessages,
    unsubscribeFromMessages,
    getMessageReactions,
    toggleReaction,
    subscribeToReactions,
    unsubscribeFromReactions,
    sendMessage,
  } = useChatStore();

  const { authUser } = useAuthStore();

  const scrollerRef = useRef(null);
  const endRef = useRef(null);
  const [atBottom, setAtBottom] = useState(true);
  const lastMsgIdRef = useRef(null);
  const stickRef = useRef(true);

  const [openPickerFor, setOpenPickerFor] = useState(null);
  const timersRef = useRef(new Map());
  const getLongPressHandlers = (id, ms = 350) => ({
    onTouchStart: () => {
      const t = setTimeout(() => setOpenPickerFor(id), ms);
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

  useEffect(() => {
    if (!selectedUser?._id) return;
    getMessages(selectedUser._id);
    subscribeToMessages();
    subscribeToReactions();
    return () => {
      unsubscribeFromMessages();
      unsubscribeFromReactions();
    };
  }, [selectedUser?._id]);

  useEffect(() => {
    messages.forEach((m) => {
      if (!m.reactions) getMessageReactions(m._id);
    });
  }, [messages]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    const onScroll = () => {
      const nearBottom =
        el.scrollHeight - (el.scrollTop + el.clientHeight) < 80;
      setAtBottom(nearBottom);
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
    const last = messages[messages.length - 1]?._id;
    const justAppended = last && last !== lastMsgIdRef.current;

    if (justAppended && stickRef.current) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }

    if (last) lastMsgIdRef.current = last;
  }, [messages]);

  if (isMessagesLoading) {
    return (
      <div className="flex-1 flex flex-col overflow-auto">
        <ChatHeader />
        <MessageSkeleton />
        <MessageInput />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-auto">
      <ChatHeader />

      <div ref={scrollerRef} className="flex-1 overflow-y-auto p-4 space-y-0.5">
        {messages.map((m, i) => {
          const mine = m.senderId === authUser._id;
          const prev = messages[i - 1];
          const next = messages[i + 1];

          const groupedPrev =
            i > 0 &&
            prev?.senderId === m.senderId &&
            Math.abs(new Date(m.createdAt) - new Date(prev.createdAt)) <
              2 * 60 * 1000;

          const groupedNext =
            !!next &&
            next.senderId === m.senderId &&
            Math.abs(new Date(next.createdAt) - new Date(m.createdAt)) <
              2 * 60 * 1000;

          const showAvatar = !groupedPrev;

          const newDay =
            !prev ||
            new Date(m.createdAt).toDateString() !==
              new Date(prev?.createdAt || 0).toDateString();

          const mineSet = new Set(m.reactions?.mine || []);
          const summary = m.reactions?.summary || [];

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
                className={`grid grid-cols-[2.5rem,1fr,2.5rem] items-end gap-2 ${
                  groupedPrev ? "mt-0.5" : "mt-3"
                }`}
                ref={i === messages.length - 1 ? endRef : null}
              >
                {!mine && showAvatar ? (
                  <div className="col-start-1 row-start-1 self-end">
                    <div className="avatar">
                      <div className="size-9 rounded-full border">
                        <img
                          src={selectedUser?.profilePic || "/avatar.png"}
                          alt="avatar"
                        />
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
                  {...getLongPressHandlers(m._id)}
                >
                  {m.image && (
                    <img
                      src={m.image}
                      alt="attachment"
                      className="rounded-lg mb-2 max-w-[260px]"
                    />
                  )}

                  {m.text && (
                    <div
                      dir="auto"
                      className="whitespace-pre-wrap leading-relaxed [&>a]:break-all [&>a]:underline [&>a:hover]:text-primary-content"
                    >
                      {linkify(m.text)}
                    </div>
                  )}

                  <time
                    className={[
                      "mt-1.5 text-[10px] whitespace-nowrap",
                      mine
                        ? "text-primary-content/70 self-end"
                        : "text-base-content/70 self-start",
                      "block",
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
                        onClick={() => toggleReaction(m._id, e)}
                        className="h-7 w-7 flex items-center justify-center rounded-full hover:bg-base-200"
                        aria-label={`React ${e}`}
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

                  {openPickerFor === m._id && (
                    <div
                      className={[
                        "absolute z-30",
                        "max-w-[calc(100vw-2rem)]",
                        mine ? "right-0" : "left-0",
                        "top-full mt-2 md:top-auto md:bottom-full md:mb-2",
                      ].join(" ")}
                    >
                      <WebComponentPicker
                        onSelect={(emoji) => {
                          toggleReaction(m._id, emoji);
                          setOpenPickerFor(null);
                        }}
                      />
                    </div>
                  )}
                </div>

                {mine && showAvatar ? (
                  <div className="col-start-3 row-start-1 justify-self-end self-end">
                    <div className="avatar">
                      <div className="size-9 rounded-full border">
                        <img
                          src={authUser.profilePic || "/avatar.png"}
                          alt="avatar"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="col-start-3 row-start-1" />
                )}

                {summary.length > 0 && (
                  <div
                    className={[
                      "col-start-2 row-start-2 mt-1 pt-0.5",
                      mine ? "justify-self-end" : "justify-self-start",
                    ].join(" ")}
                  >
                    <div className="flex flex-wrap gap-1">
                      {summary.map(({ emoji, count }) => {
                        const iReacted = mineSet.has(emoji);
                        return (
                          <button
                            key={emoji}
                            onClick={() => toggleReaction(m._id, emoji)}
                            className={[
                              "px-2 py-0.5 rounded-full text-xs border transition leading-none",
                              iReacted
                                ? "bg-primary/10 border-primary/30 text-primary"
                                : "bg-base-200 border-base-300 text-base-content/80 hover:bg-base-300",
                            ].join(" ")}
                            aria-label={`Toggle ${emoji}`}
                          >
                            <span className="mr-1">{emoji}</span>
                            <span className="tabular-nums">{count}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </Fragment>
          );
        })}
      </div>

      <MessageInput onSend={sendMessage} />
    </div>
  );
}
