import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  FaComments,
  FaPaperPlane,
  FaTrash,
  FaArrowDown,
} from "react-icons/fa";
import {
  getMessages,
  sendMessage,
  deleteMessage,
  type ChatMessage,
} from "../services/chatApi";
import { useAuth } from "../context/AuthContext";

const POLL_INTERVAL_MS = 4000;

// Messages from the same person within this window are grouped together
// (name + avatar shown once) so the conversation reads like a clean thread.
const GROUP_WINDOW_MS = 5 * 60 * 1000;

// Each person gets one consistent name colour, so you can tell who is
// talking at a glance without reading the name every time.
const NAME_COLORS = [
  "#2c7a75",
  "#a86c14",
  "#3a6a94",
  "#7a4f96",
  "#c1401f",
  "#2f7d4f",
  "#b5446e",
  "#5b6b1f",
];

const colorFor = (name: string) => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return NAME_COLORS[hash % NAME_COLORS.length];
};

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

// Server stores UTC timestamps ("YYYY-MM-DD HH:MM:SS"); show them in the
// viewer's local time.
const parseDate = (iso: string) =>
  new Date(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z");

const formatTime = (iso: string) => {
  const d = parseDate(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

const dayKey = (iso: string) => {
  const d = parseDate(iso);
  return isNaN(d.getTime()) ? "" : d.toDateString();
};

const dayLabel = (iso: string) => {
  const d = parseDate(iso);
  if (isNaN(d.getTime())) return "";

  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";

  return d.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

// Turns web links in a message into clickable links.
const renderText = (text: string) =>
  text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer">
        {part}
      </a>
    ) : (
      part
    )
  );

const Chat = () => {
  const { user, isAdmin } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [unread, setUnread] = useState(0);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const nearBottom = useRef(true);
  const firstLoad = useRef(true);
  const lastSeenId = useRef<number | null>(null);

  const loadMessages = async () => {
    try {
      const data = await getMessages();

      // Only update when something actually changed, so the 4-second
      // refresh never makes the screen jump or flicker.
      setMessages((prev) => {
        const sameLength = prev.length === data.length;
        const sameLast =
          prev[prev.length - 1]?.id === data[data.length - 1]?.id;
        return sameLength && sameLast ? prev : data;
      });
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    loadMessages();
    const interval = setInterval(loadMessages, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, []);

  const scrollToBottom = (smooth: boolean) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
    setUnread(0);
  };

  // Scroll to the newest message when you open the chat, when you send one,
  // or when you are already at the bottom. If you scrolled up to read old
  // messages, stay where you are and show a "new messages" button instead.
  useLayoutEffect(() => {
    if (messages.length === 0) return;

    const last = messages[messages.length - 1];
    const isNew = lastSeenId.current !== last.id;
    lastSeenId.current = last.id;

    if (firstLoad.current) {
      firstLoad.current = false;
      scrollToBottom(false);
      return;
    }

    if (!isNew) return;

    if (nearBottom.current || last.username === user?.username) {
      scrollToBottom(true);
    } else {
      setUnread((n) => n + 1);
    }
  }, [messages]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    nearBottom.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (nearBottom.current) setUnread(0);
  };

  const resizeInput = () => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 140) + "px";
  };

  const submitMessage = async () => {
    const text = draft.trim();
    if (!text || sending) return;

    setSending(true);
    try {
      await sendMessage(text);
      setDraft("");
      requestAnimationFrame(resizeInput);
      await loadMessages();
      inputRef.current?.focus();
    } catch (error) {
      console.error(error);
      alert("Failed to send message.");
    } finally {
      setSending(false);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    submitMessage();
  };

  // Enter sends, Shift+Enter makes a new line.
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitMessage();
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Delete this message for everyone?")) return;
    try {
      await deleteMessage(id);
      await loadMessages();
    } catch (error) {
      console.error(error);
      alert("Failed to delete message.");
    }
  };

  const people = new Set(messages.map((m) => m.username)).size;

  return (
    <div className="page-container">
      <div className="page-title-row">
        <h1 className="page-title">
          <FaComments /> Team Chat
        </h1>
      </div>

      <div className="form-card chat-card">
        <div className="chat-topbar">
          <div>
            <div className="chat-topbar-title">Team Chat</div>
            <div className="chat-topbar-sub">
              Everyone signed in to FleetMaster can read and post here
            </div>
          </div>
          <div className="chat-topbar-count">
            {messages.length} message{messages.length === 1 ? "" : "s"}
            {people > 0 && <> · {people} {people === 1 ? "person" : "people"}</>}
          </div>
        </div>

        <div className="chat-messages-wrap">
          <div
            className="chat-messages"
            ref={scrollRef}
            onScroll={handleScroll}
          >
            {messages.length === 0 && (
              <div className="chat-empty">
                <FaComments />
                <strong>No messages yet</strong>
                <span>Type below to start the conversation.</span>
              </div>
            )}

            {messages.map((m, i) => {
              const prev = messages[i - 1];
              const isMine = m.username === user?.username;

              const newDay = !prev || dayKey(prev.createdAt) !== dayKey(m.createdAt);

              const grouped =
                !newDay &&
                prev &&
                prev.username === m.username &&
                parseDate(m.createdAt).getTime() -
                  parseDate(prev.createdAt).getTime() <
                  GROUP_WINDOW_MS;

              const color = colorFor(m.username);

              return (
                <div key={m.id} className="chat-item">
                  {newDay && (
                    <div className="chat-day">
                      <span>{dayLabel(m.createdAt)}</span>
                    </div>
                  )}

                  <div
                    className={`chat-row ${isMine ? "chat-mine" : "chat-theirs"} ${
                      grouped ? "chat-grouped" : ""
                    }`}
                  >
                    {!isMine && (
                      <div
                        className="chat-avatar"
                        style={{
                          background: color,
                          visibility: grouped ? "hidden" : "visible",
                        }}
                        aria-hidden="true"
                      >
                        {initialsOf(m.username)}
                      </div>
                    )}

                    <div className="chat-bubble">
                      {!grouped && !isMine && (
                        <div className="chat-bubble-head">
                          <span
                            className="chat-bubble-name"
                            style={{ color }}
                          >
                            {m.username}
                          </span>
                          {m.role === "admin" && (
                            <span className="chat-badge-admin">Admin</span>
                          )}
                        </div>
                      )}

                      <div className="chat-bubble-text">
                        {renderText(m.message)}
                      </div>

                      <div className="chat-bubble-foot">
                        <span className="chat-bubble-time">
                          {formatTime(m.createdAt)}
                        </span>
                        {isAdmin && (
                          <button
                            type="button"
                            className="chat-delete-btn"
                            onClick={() => handleDelete(m.id)}
                            title="Delete message"
                            aria-label="Delete message"
                          >
                            <FaTrash />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {unread > 0 && (
            <button
              type="button"
              className="chat-jump"
              onClick={() => scrollToBottom(true)}
            >
              <FaArrowDown /> {unread} new message{unread === 1 ? "" : "s"}
            </button>
          )}
        </div>

        <form className="chat-input-row" onSubmit={handleSend}>
          <textarea
            ref={inputRef}
            rows={1}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              resizeInput();
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            autoFocus
          />
          <button
            type="submit"
            className="chat-send-btn"
            disabled={sending || !draft.trim()}
          >
            <FaPaperPlane />
            <span>Send</span>
          </button>
        </form>
        <div className="chat-hint">
          Press <kbd>Enter</kbd> to send · <kbd>Shift</kbd> + <kbd>Enter</kbd> for a new line
        </div>
      </div>
    </div>
  );
};

export default Chat;
