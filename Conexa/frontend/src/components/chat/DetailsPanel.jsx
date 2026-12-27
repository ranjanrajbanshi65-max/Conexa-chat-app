import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  Bell,
  BellOff,
  Check,
  ChevronRight,
  File,
  Image as ImageIcon,
  Link as LinkIcon,
  MoreVertical,
  Phone,
  Search,
  Shield,
  Trash2,
  User,
  Video,
  X,
} from "lucide-react";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function getAuthToken() {
  return (
    localStorage.getItem("token") ||
    localStorage.getItem("accessToken") ||
    localStorage.getItem("conexaToken") ||
    ""
  );
}

async function apiFetch(path, options = {}) {
  const token = getAuthToken();

  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(
      data?.message ||
        data?.error ||
        `Request failed with status ${response.status}`
    );
  }

  return data;
}

function idOf(value) {
  if (!value) return "";

  if (typeof value === "string") return value;

  return String(
    value._id ||
      value.id ||
      value.userId ||
      value.conversationId ||
      ""
  );
}

function getInitial(name = "") {
  const value = String(name || "").trim();

  if (!value) return "?";

  return value
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function formatDate(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function Avatar({ name, image, size = "md", online = false }) {
  const sizeClass =
    size === "lg"
      ? "h-20 w-20 text-xl"
      : size === "sm"
      ? "h-9 w-9 text-xs"
      : "h-11 w-11 text-sm";

  return (
    <div className="relative shrink-0">
      {image ? (
        <img
          src={image}
          alt={name || "User"}
          className={`${sizeClass} rounded-full object-cover`}
        />
      ) : (
        <div
          className={`${sizeClass} flex items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 font-bold text-white`}
        >
          {getInitial(name)}
        </div>
      )}

      {online && (
        <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-[#0c1018]" />
      )}
    </div>
  );
}

function SectionTitle({ children }) {
  return (
    <div className="px-4 pb-2 pt-5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
      {children}
    </div>
  );
}

function ActionButton({
  icon,
  title,
  description,
  onClick,
  danger = false,
  disabled = false,
  right,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex w-full items-center gap-3 px-4 py-3 text-left transition ${
        danger
          ? "hover:bg-red-50 dark:hover:bg-red-500/10"
          : "hover:bg-slate-50 dark:hover:bg-white/[0.04]"
      } disabled:cursor-not-allowed disabled:opacity-50`}
    >
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
          danger
            ? "bg-red-50 text-red-500 dark:bg-red-500/10"
            : "bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300"
        }`}
      >
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <p
          className={`text-sm font-medium ${
            danger
              ? "text-red-600 dark:text-red-400"
              : "text-slate-800 dark:text-slate-200"
          }`}
        >
          {title}
        </p>

        {description && (
          <p className="mt-0.5 text-xs text-slate-400">
            {description}
          </p>
        )}
      </div>

      {right}
    </button>
  );
}

export default function DetailsPanel({
  conversation,
  onClose,
  onCall,
  onVideoCall,
  onJumpToMessage,
  onArchivedChange,
  onCleared,
  onDeleted,
}) {
  const [loading, setLoading] = useState(true);
  const [details, setDetails] = useState(null);

  const [muted, setMuted] = useState(false);
  const [archived, setArchived] = useState(false);

  const [activeTab, setActiveTab] = useState("media");

  const [media, setMedia] = useState([]);
  const [links, setLinks] = useState([]);
  const [files, setFiles] = useState([]);

  const [searchOpen, setSearchOpen] = useState(false);
  const [messageSearch, setMessageSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);

  const [menuOpen, setMenuOpen] = useState(false);

  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");

  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const conversationId = useMemo(
    () => idOf(conversation),
    [conversation]
  );

  const participant = useMemo(() => {
    if (!conversation) return null;

    return (
      conversation.participant ||
      conversation.otherUser ||
      conversation.user ||
      conversation.contact ||
      conversation.members?.find(
        (member) =>
          idOf(member) !==
          idOf(
            JSON.parse(localStorage.getItem("conexaUser") || "{}")
          )
      ) ||
      null
    );
  }, [conversation]);

  const displayName = useMemo(() => {
    return (
      participant?.name ||
      participant?.fullName ||
      participant?.displayName ||
      conversation?.name ||
      conversation?.title ||
      participant?.username ||
      "Conversation"
    );
  }, [participant, conversation]);

  const username = useMemo(() => {
    return (
      participant?.username ||
      conversation?.username ||
      ""
    );
  }, [participant, conversation]);

  const avatar = useMemo(() => {
    return (
      participant?.avatar ||
      participant?.profilePicture ||
      participant?.photo ||
      conversation?.avatar ||
      conversation?.image ||
      ""
    );
  }, [participant, conversation]);

  const online = Boolean(
    participant?.online ??
      participant?.isOnline ??
      conversation?.online ??
      conversation?.isOnline
  );

  const loadDetails = useCallback(async () => {
    if (!conversationId) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setActionError("");

      const data = await apiFetch(
        `/messages/conversations/${conversationId}`
      );

      const conversationData =
        data?.conversation ||
        data?.data ||
        data ||
        {};

      setDetails(conversationData);

      setMuted(
        Boolean(
          conversationData?.muted ??
            conversationData?.isMuted ??
            conversation?.muted ??
            false
        )
      );

      setArchived(
        Boolean(
          conversationData?.archived ??
            conversationData?.isArchived ??
            conversation?.archived ??
            false
        )
      );

      const messages =
        conversationData?.messages ||
        data?.messages ||
        [];

      const extractedMedia = [];
      const extractedFiles = [];
      const extractedLinks = [];

      messages.forEach((message) => {
        const attachments =
          message?.attachments ||
          message?.files ||
          [];

        attachments.forEach((attachment) => {
          const url =
            attachment?.url ||
            attachment?.secure_url ||
            attachment?.path ||
            attachment?.src ||
            "";

          const type = String(
            attachment?.type ||
              attachment?.mimeType ||
              attachment?.contentType ||
              ""
          ).toLowerCase();

          const name =
            attachment?.name ||
            attachment?.fileName ||
            "Attachment";

          if (
            type.startsWith("image/") ||
            /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(name)
          ) {
            extractedMedia.push({
              ...attachment,
              url,
              name,
              messageId: idOf(message),
            });
          } else {
            extractedFiles.push({
              ...attachment,
              url,
              name,
              messageId: idOf(message),
            });
          }
        });

        const text =
          message?.content ||
          message?.text ||
          "";

        if (text) {
          const urls =
            text.match(
              /(https?:\/\/[^\s]+)/gi
            ) || [];

          urls.forEach((url) => {
            extractedLinks.push({
              url,
              messageId: idOf(message),
              date:
                message?.createdAt ||
                message?.updatedAt,
            });
          });
        }
      });

      setMedia(extractedMedia);
      setFiles(extractedFiles);
      setLinks(extractedLinks);
    } catch (error) {
      console.error("DetailsPanel load error:", error);
      setActionError(error.message || "Failed to load conversation details.");
    } finally {
      setLoading(false);
    }
  }, [conversationId, conversation]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const runMessageSearch = useCallback(async () => {
    const query = messageSearch.trim();

    if (!query || !conversationId) {
      setSearchResults([]);
      return;
    }

    try {
      setActionLoading(true);
      setActionError("");

      const data = await apiFetch(
        `/messages/conversations/${conversationId}?search=${encodeURIComponent(
          query
        )}`
      );

      const results =
        data?.messages ||
        data?.results ||
        data?.data ||
        [];

      setSearchResults(Array.isArray(results) ? results : []);
    } catch (error) {
      console.error("Message search error:", error);
      setActionError(error.message || "Search failed.");
    } finally {
      setActionLoading(false);
    }
  }, [conversationId, messageSearch]);

  useEffect(() => {
    if (!searchOpen) return;

    const timer = setTimeout(() => {
      runMessageSearch();
    }, 350);

    return () => clearTimeout(timer);
  }, [searchOpen, messageSearch, runMessageSearch]);

  const toggleMute = async () => {
    if (!conversationId) return;

    try {
      setActionLoading(true);
      setActionError("");

      const nextValue = !muted;

      const data = await apiFetch(
        `/messages/conversations/${conversationId}/mute`,
        {
          method: "PATCH",
          body: JSON.stringify({
            muted: nextValue,
          }),
        }
      );

      setMuted(
        Boolean(
          data?.muted ??
            data?.conversation?.muted ??
            nextValue
        )
      );
    } catch (error) {
      console.error("Mute error:", error);
      setActionError(error.message || "Unable to update mute setting.");
    } finally {
      setActionLoading(false);
    }
  };

  const toggleArchive = async () => {
    if (!conversationId) return;

    try {
      setActionLoading(true);
      setActionError("");

      const nextValue = !archived;

      const data = await apiFetch(
        `/messages/conversations/${conversationId}/archive`,
        {
          method: "PATCH",
          body: JSON.stringify({
            archived: nextValue,
          }),
        }
      );

      const newValue = Boolean(
        data?.archived ??
          data?.conversation?.archived ??
          nextValue
      );

      setArchived(newValue);

      if (onArchivedChange) {
        onArchivedChange(newValue);
      }
    } catch (error) {
      console.error("Archive error:", error);
      setActionError(
        error.message || "Unable to update archive setting."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const clearChat = async () => {
    if (!conversationId) return;

    try {
      setActionLoading(true);
      setActionError("");

      await apiFetch(
        `/messages/conversations/${conversationId}`,
        {
          method: "DELETE",
          body: JSON.stringify({
            clearMessagesOnly: true,
          }),
        }
      );

      setShowClearConfirm(false);
      setMedia([]);
      setFiles([]);
      setLinks([]);
      setSearchResults([]);

      if (onCleared) {
        onCleared();
      }
    } catch (error) {
      console.error("Clear chat error:", error);
      setActionError(
        error.message || "Unable to clear messages."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const deleteConversation = async () => {
    if (!conversationId) return;

    try {
      setActionLoading(true);
      setActionError("");

      await apiFetch(
        `/messages/conversations/${conversationId}`,
        {
          method: "DELETE",
          body: JSON.stringify({
            deleteConversation: true,
          }),
        }
      );

      setShowDeleteConfirm(false);

      if (onDeleted) {
        onDeleted();
      }

      if (onClose) {
        onClose();
      }
    } catch (error) {
      console.error("Delete conversation error:", error);
      setActionError(
        error.message || "Unable to delete conversation."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleSearchResultClick = (message) => {
    const messageId = idOf(message);

    if (messageId && onJumpToMessage) {
      onJumpToMessage(messageId);
    }
  };

  const visibleMedia = media.slice(0, 12);
  const visibleFiles = files.slice(0, 20);
  const visibleLinks = links.slice(0, 20);

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-white dark:bg-[#0c1018]">
      {/* HEADER */}
      <div className="flex h-[72px] shrink-0 items-center justify-between border-b border-slate-200 px-4 dark:border-white/[0.06]">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar
            name={displayName}
            image={avatar}
            size="md"
            online={online}
          />

          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
              {displayName}
            </h3>

            {username ? (
              <p className="truncate text-xs text-slate-400">
                @{username}
              </p>
            ) : (
              <p className="text-xs text-slate-400">
                {online ? "Online" : "Conversation details"}
              </p>
            )}
          </div>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-white/[0.06] dark:hover:text-white"
          >
            <MoreVertical size={18} />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-11 z-30 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl dark:border-white/[0.08] dark:bg-[#151a24]">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setSearchOpen(true);
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-white/[0.05]"
              >
                <Search size={16} />
                Search messages
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setShowClearConfirm(true);
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
              >
                <Trash2 size={16} />
                Clear messages
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ERROR */}
      {actionError && (
        <div className="mx-4 mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-600 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
          <span className="flex-1">{actionError}</span>

          <button
            type="button"
            onClick={() => setActionError("")}
            className="shrink-0"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* SEARCH */}
      {searchOpen && (
        <div className="border-b border-slate-200 p-3 dark:border-white/[0.06]">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 dark:border-white/[0.08] dark:bg-white/[0.04]">
            <Search
              size={16}
              className="shrink-0 text-slate-400"
            />

            <input
              value={messageSearch}
              onChange={(event) =>
                setMessageSearch(event.target.value)
              }
              placeholder="Search messages..."
              autoFocus
              className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 dark:text-white"
            />

            {messageSearch && (
              <button
                type="button"
                onClick={() => setMessageSearch("")}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X size={15} />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setMessageSearch("");
                setSearchResults([]);
              }}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X size={17} />
            </button>
          </div>

          {messageSearch && (
            <div className="mt-2 max-h-48 overflow-y-auto">
              {actionLoading ? (
                <p className="px-2 py-3 text-xs text-slate-400">
                  Searching...
                </p>
              ) : searchResults.length === 0 ? (
                <p className="px-2 py-3 text-xs text-slate-400">
                  No messages found.
                </p>
              ) : (
                searchResults.map((message, index) => (
                  <button
                    key={idOf(message) || index}
                    type="button"
                    onClick={() =>
                      handleSearchResultClick(message)
                    }
                    className="block w-full rounded-lg px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                  >
                    <p className="line-clamp-2 text-sm text-slate-700 dark:text-slate-200">
                      {message?.content ||
                        message?.text ||
                        "Message"}
                    </p>

                    <p className="mt-1 text-[10px] text-slate-400">
                      {formatDate(
                        message?.createdAt ||
                          message?.updatedAt
                      )}
                    </p>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* SCROLLABLE CONTENT */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* PROFILE */}
        <div className="flex flex-col items-center border-b border-slate-200 px-4 py-7 dark:border-white/[0.06]">
          <Avatar
            name={displayName}
            image={avatar}
            size="lg"
            online={online}
          />

          <h2 className="mt-3 max-w-full truncate text-lg font-bold text-slate-900 dark:text-white">
            {displayName}
          </h2>

          {username && (
            <p className="mt-0.5 text-sm text-slate-400">
              @{username}
            </p>
          )}

          {participant?.bio && (
            <p className="mt-3 max-w-[280px] text-center text-xs leading-5 text-slate-500 dark:text-slate-400">
              {participant.bio}
            </p>
          )}

          <div className="mt-5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCall?.(conversation)}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-indigo-100 hover:text-indigo-600 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-400"
              title="Voice call"
            >
              <Phone size={17} />
            </button>

            <button
              type="button"
              onClick={() => onVideoCall?.(conversation)}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-indigo-100 hover:text-indigo-600 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-400"
              title="Video call"
            >
              <Video size={17} />
            </button>
          </div>
        </div>

        {/* QUICK OPTIONS */}
        <SectionTitle>Conversation</SectionTitle>

        <div className="border-b border-slate-200 dark:border-white/[0.06]">
          <ActionButton
            icon={
              muted ? (
                <BellOff size={17} />
              ) : (
                <Bell size={17} />
              )
            }
            title={muted ? "Unmute notifications" : "Mute notifications"}
            description={
              muted
                ? "Notifications are currently muted"
                : "Receive notifications for new messages"
            }
            onClick={toggleMute}
            disabled={actionLoading}
            right={
              <div
                className={`h-5 w-9 rounded-full p-0.5 transition ${
                  muted
                    ? "bg-indigo-600"
                    : "bg-slate-300 dark:bg-slate-600"
                }`}
              >
                <div
                  className={`h-4 w-4 rounded-full bg-white shadow transition ${
                    muted ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </div>
            }
          />

          <ActionButton
            icon={<Archive size={17} />}
            title={archived ? "Unarchive conversation" : "Archive conversation"}
            description={
              archived
                ? "Conversation is archived"
                : "Move this conversation to archive"
            }
            onClick={toggleArchive}
            disabled={actionLoading}
            right={
              archived ? (
                <Check
                  size={17}
                  className="text-indigo-500"
                />
              ) : (
                <ChevronRight
                  size={17}
                  className="text-slate-400"
                />
              )
            }
          />

          <ActionButton
            icon={<Search size={17} />}
            title="Search messages"
            description="Find something from this conversation"
            onClick={() => setSearchOpen(true)}
            right={
              <ChevronRight
                size={17}
                className="text-slate-400"
              />
            }
          />
        </div>

        {/* SHARED CONTENT */}
        <SectionTitle>Shared content</SectionTitle>

        <div className="border-b border-slate-200 dark:border-white/[0.06]">
          <div className="flex gap-1 overflow-x-auto px-4 pb-3">
            <button
              type="button"
              onClick={() => setActiveTab("media")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                activeTab === "media"
                  ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400"
                  : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.04]"
              }`}
            >
              Media
              {media.length > 0 && ` (${media.length})`}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("files")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                activeTab === "files"
                  ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400"
                  : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.04]"
              }`}
            >
              Files
              {files.length > 0 && ` (${files.length})`}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("links")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                activeTab === "links"
                  ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400"
                  : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.04]"
              }`}
            >
              Links
              {links.length > 0 && ` (${links.length})`}
            </button>
          </div>

          <div className="px-4 pb-5">
            {loading ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Loading shared content...
              </div>
            ) : activeTab === "media" ? (
              visibleMedia.length === 0 ? (
                <div className="py-8 text-center">
                  <ImageIcon
                    size={25}
                    className="mx-auto text-slate-300 dark:text-slate-600"
                  />
                  <p className="mt-2 text-xs text-slate-400">
                    No shared media
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {visibleMedia.map((item, index) => (
                    <button
                      type="button"
                      key={`${item.messageId || "media"}-${index}`}
                      onClick={() => {
                        if (item.url) {
                          window.open(
                            item.url,
                            "_blank",
                            "noopener,noreferrer"
                          );
                        }
                      }}
                      className="aspect-square overflow-hidden rounded-lg bg-slate-100 dark:bg-white/[0.05]"
                    >
                      {item.url ? (
                        <img
                          src={item.url}
                          alt={item.name || "Shared media"}
                          className="h-full w-full object-cover transition hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <ImageIcon
                            size={22}
                            className="text-slate-400"
                          />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              )
            ) : activeTab === "files" ? (
              visibleFiles.length === 0 ? (
                <div className="py-8 text-center">
                  <File
                    size={25}
                    className="mx-auto text-slate-300 dark:text-slate-600"
                  />
                  <p className="mt-2 text-xs text-slate-400">
                    No shared files
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {visibleFiles.map((file, index) => (
                    <button
                      type="button"
                      key={`${file.messageId || "file"}-${index}`}
                      onClick={() => {
                        if (file.url) {
                          window.open(
                            file.url,
                            "_blank",
                            "noopener,noreferrer"
                          );
                        }
                      }}
                      className="flex w-full items-center gap-3 rounded-lg border border-slate-200 p-3 text-left transition hover:bg-slate-50 dark:border-white/[0.06] dark:hover:bg-white/[0.04]"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
                        <File size={17} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                          {file.name || "File"}
                        </p>

                        <p className="mt-0.5 text-[10px] text-slate-400">
                          Shared file
                        </p>
                      </div>

                      <ChevronRight
                        size={15}
                        className="shrink-0 text-slate-400"
                      />
                    </button>
                  ))}
                </div>
              )
            ) : visibleLinks.length === 0 ? (
              <div className="py-8 text-center">
                <LinkIcon
                  size={25}
                  className="mx-auto text-slate-300 dark:text-slate-600"
                />
                <p className="mt-2 text-xs text-slate-400">
                  No shared links
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {visibleLinks.map((link, index) => (
                  <button
                    type="button"
                    key={`${link.messageId || "link"}-${index}`}
                    onClick={() =>
                      window.open(
                        link.url,
                        "_blank",
                        "noopener,noreferrer"
                      )
                    }
                    className="flex w-full items-center gap-3 rounded-lg border border-slate-200 p-3 text-left transition hover:bg-slate-50 dark:border-white/[0.06] dark:hover:bg-white/[0.04]"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400">
                      <LinkIcon size={17} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                        {link.url}
                      </p>

                      {link.date && (
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {formatDate(link.date)}
                        </p>
                      )}
                    </div>

                    <ChevronRight
                      size={15}
                      className="shrink-0 text-slate-400"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* CONTACT */}
        <SectionTitle>Contact</SectionTitle>

        <div className="border-b border-slate-200 dark:border-white/[0.06]">
          <ActionButton
            icon={<User size={17} />}
            title="View profile"
            description={
              username
                ? `@${username}`
                : "Open contact profile"
            }
            onClick={() => {
              const userId =
                idOf(participant) ||
                idOf(conversation?.user);

              if (userId) {
                window.dispatchEvent(
                  new CustomEvent("conexa:view-profile", {
                    detail: { userId },
                  })
                );
              }
            }}
            right={
              <ChevronRight
                size={17}
                className="text-slate-400"
              />
            }
          />

          <ActionButton
            icon={<Shield size={17} />}
            title="Privacy and security"
            description="Manage conversation privacy"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent(
                  "conexa:open-privacy-settings"
                )
              );
            }}
            right={
              <ChevronRight
                size={17}
                className="text-slate-400"
              />
            }
          />
        </div>

        {/* DANGER ZONE */}
        <SectionTitle>Danger zone</SectionTitle>

        <div className="pb-6">
          <ActionButton
            icon={<Trash2 size={17} />}
            title="Clear messages"
            description="Remove messages from this conversation"
            onClick={() => setShowClearConfirm(true)}
            disabled={actionLoading}
            danger
          />

          <ActionButton
            icon={<Trash2 size={17} />}
            title="Delete conversation"
            description="Remove this conversation"
            onClick={() => setShowDeleteConfirm(true)}
            disabled={actionLoading}
            danger
          />
        </div>
      </div>

      {/* CLEAR CONFIRMATION */}
      {showClearConfirm && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl dark:bg-[#171c26]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Clear messages?
                </h3>

                <p className="mt-1 text-sm leading-5 text-slate-500 dark:text-slate-400">
                  This will remove the messages from this conversation.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                disabled={actionLoading}
                className="flex-1 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-white/[0.08] dark:text-slate-200 dark:hover:bg-white/[0.04]"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={clearChat}
                disabled={actionLoading}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {actionLoading ? "Clearing..." : "Clear"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION */}
      {showDeleteConfirm && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl dark:bg-[#171c26]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Delete conversation?
                </h3>

                <p className="mt-1 text-sm leading-5 text-slate-500 dark:text-slate-400">
                  This action removes the conversation from your chat list.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                disabled={actionLoading}
                className="flex-1 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-white/[0.08] dark:text-slate-200 dark:hover:bg-white/[0.04]"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={deleteConversation}
                disabled={actionLoading}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {actionLoading ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}