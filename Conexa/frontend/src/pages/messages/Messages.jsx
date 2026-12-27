import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import "./Messages.css";
import { useAuth } from "../../context/AuthContext";

const rawApiUrl =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

const API_URL = rawApiUrl
  .replace(/\/+$/, "")
  .endsWith("/api")
  ? rawApiUrl.replace(/\/+$/, "")
  : `${rawApiUrl.replace(/\/+$/, "")}/api`;

// ============================================================
// HELPERS
// ============================================================

const getToken = () =>
  localStorage.getItem("token") ||
  localStorage.getItem("accessToken") ||
  localStorage.getItem("conexaToken") ||
  "";

const getId = (value) => {
  if (!value) return "";

  if (typeof value === "string") return value;

  return (
    value._id ||
    value.id ||
    value.userId ||
    ""
  );
};

const getName = (user) =>
  user?.name ||
  user?.username ||
  "User";

const getInitials = (name = "User") => {
  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (!parts.length) return "U";

  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();
};

const formatTime = (date) => {
  if (!date) return "";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "";
  }

  return parsed.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatConversationTime = (date) => {
  if (!date) return "";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "";
  }

  const now = new Date();

  const sameDay =
    parsed.toDateString() ===
    now.toDateString();

  if (sameDay) {
    return formatTime(parsed);
  }

  return parsed.toLocaleDateString([], {
    month: "short",
    day: "numeric",
  });
};

const getOtherParticipant = (
  conversation,
  currentUserId
) => {
  const participants =
    Array.isArray(
      conversation?.participants
    )
      ? conversation.participants
      : [];

  return (
    participants.find(
      (participant) =>
        getId(participant) !==
        String(currentUserId)
    ) ||
    participants[0] ||
    null
  );
};

const normalizeConversation = (
  conversation,
  currentUserId
) => {
  if (!conversation) return null;

  const other = getOtherParticipant(
    conversation,
    currentUserId
  );

  const lastMessage =
    conversation.lastMessage || null;

  return {
    ...conversation,

    id:
      conversation._id ||
      conversation.id,

    otherUser: other,

    title: getName(other),

    avatar:
      other?.avatar ||
      other?.profilePicture ||
      "",

    lastMessageText:
      lastMessage?.content ||
      conversation.lastMessageText ||
      "Start a conversation",

    lastMessageAt:
      lastMessage?.createdAt ||
      conversation.lastMessageAt ||
      conversation.updatedAt ||
      null,

    unreadCount:
      Number(
        conversation.unreadCount || 0
      ),
  };
};

// ============================================================
// API
// ============================================================

const apiRequest = async (
  endpoint,
  options = {}
) => {
  const token = getToken();

  const headers = {
    ...(options.body
      ? {
          "Content-Type":
            "application/json",
        }
      : {}),
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization =
      `Bearer ${token}`;
  }

  const response = await fetch(
    `${API_URL}${endpoint}`,
    {
      ...options,
      headers,
      credentials: "include",
    }
  );

  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const error = new Error(
      data?.message ||
        `Request failed with status ${response.status}`
    );

    error.status = response.status;
    error.data = data;

    throw error;
  }

  return data;
};

// ============================================================
// COMPONENT
// ============================================================

export default function Messages() {
  const { user } = useAuth();

  const currentUserId = getId(user);

  // ----------------------------------------------------------
  // STATE
  // ----------------------------------------------------------

  const [conversations, setConversations] =
    useState([]);

  const [friends, setFriends] =
    useState([]);

  const [selectedConversation, setSelectedConversation] =
    useState(null);

  const [messages, setMessages] =
    useState([]);

  const [messageText, setMessageText] =
    useState("");

  const [searchText, setSearchText] =
    useState("");

  const [activeSection, setActiveSection] =
    useState("all");

  const [loadingConversations, setLoadingConversations] =
    useState(true);

  const [loadingMessages, setLoadingMessages] =
    useState(false);

  const [sending, setSending] =
    useState(false);

  const [pageError, setPageError] =
    useState("");

  const [messageError, setMessageError] =
    useState("");

  const [showNewConversation, setShowNewConversation] =
    useState(false);

  const [showMobileChat, setShowMobileChat] =
    useState(false);

  const [editingMessageId, setEditingMessageId] =
    useState(null);

  const [editingText, setEditingText] =
    useState("");

  const messagesEndRef =
    useRef(null);

  const inputRef =
    useRef(null);

  // ----------------------------------------------------------
  // LOAD CONVERSATIONS
  // ----------------------------------------------------------

  const loadConversations =
    useCallback(async () => {
      setLoadingConversations(true);
      setPageError("");

      try {
        const data =
          await apiRequest(
            "/messages/conversations"
          );

        const list =
          Array.isArray(
            data?.conversations
          )
            ? data.conversations
            : Array.isArray(data?.data)
            ? data.data
            : Array.isArray(data)
            ? data
            : [];

        const normalized =
          list
            .map((conversation) =>
              normalizeConversation(
                conversation,
                currentUserId
              )
            )
            .filter(
              (conversation) =>
                Boolean(
                  conversation?.id
                )
            );

        setConversations(normalized);

        // Automatically open first conversation.
        if (
          normalized.length > 0 &&
          !selectedConversation
        ) {
          setSelectedConversation(
            normalized[0]
          );
        }
      } catch (error) {
        console.error(
          "Load conversations failed:",
          error
        );

        setPageError(
          error.message ||
            "Unable to load conversations."
        );

        setConversations([]);
      } finally {
        setLoadingConversations(false);
      }
    }, [
      currentUserId,
      selectedConversation,
    ]);

  // ----------------------------------------------------------
  // LOAD FRIENDS
  // ----------------------------------------------------------

  const loadFriends =
    useCallback(async () => {
      try {
        /*
         * Backend currently exposes:
         *
         * GET /api/contacts
         *
         * NOT:
         *
         * GET /api/contacts/friends
         */
        const data =
          await apiRequest(
            "/contacts"
          );

        const list =
          Array.isArray(
            data?.contacts
          )
            ? data.contacts
            : Array.isArray(data?.users)
            ? data.users
            : Array.isArray(data?.data)
            ? data.data
            : [];

        setFriends(list);
      } catch (error) {
        console.error(
          "Load friends failed:",
          error
        );

        setFriends([]);
      }
    }, []);

  // ----------------------------------------------------------
  // INITIAL LOAD
  // ----------------------------------------------------------

  useEffect(() => {
    if (!currentUserId) {
      return;
    }

    loadConversations();
    loadFriends();
  }, [
    currentUserId,
    loadConversations,
    loadFriends,
  ]);

  // ----------------------------------------------------------
  // LOAD MESSAGES
  // ----------------------------------------------------------

  const loadMessages =
    useCallback(
      async (conversationId) => {
        if (!conversationId) {
          setMessages([]);
          return;
        }

        setLoadingMessages(true);
        setMessageError("");

        try {
          const data =
            await apiRequest(
              `/messages/conversations/${conversationId}?page=1&limit=100`
            );

          const list =
            Array.isArray(
              data?.messages
            )
              ? data.messages
              : Array.isArray(data?.data)
              ? data.data
              : Array.isArray(data)
              ? data
              : [];

          setMessages(list);

          // Mark as read.
          try {
            await apiRequest(
              `/messages/conversations/${conversationId}/read`,
              {
                method: "POST",
              }
            );
          } catch (readError) {
            console.warn(
              "Could not mark conversation as read:",
              readError
            );
          }
        } catch (error) {
          console.error(
            "Load messages failed:",
            error
          );

          setMessages([]);

          setMessageError(
            error.message ||
              "Unable to load messages."
          );
        } finally {
          setLoadingMessages(false);
        }
      },
      []
    );

  // ----------------------------------------------------------
  // WHEN CONVERSATION CHANGES
  // ----------------------------------------------------------

  useEffect(() => {
    if (
      selectedConversation?.id
    ) {
      loadMessages(
        selectedConversation.id
      );
    } else {
      setMessages([]);
    }
  }, [
    selectedConversation?.id,
    loadMessages,
  ]);

  // ----------------------------------------------------------
  // SCROLL TO BOTTOM
  // ----------------------------------------------------------

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  // ----------------------------------------------------------
  // SELECT CONVERSATION
  // ----------------------------------------------------------

  const handleSelectConversation =
    (conversation) => {
      setSelectedConversation(
        conversation
      );

      setShowMobileChat(true);
      setMessageError("");
      setEditingMessageId(null);

      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    };

  // ----------------------------------------------------------
  // CREATE DIRECT CONVERSATION
  // ----------------------------------------------------------

  const createConversation =
    async (friend) => {
      const friendId =
        getId(friend);

      if (!friendId) {
        throw new Error(
          "This user does not have a valid ID."
        );
      }

      /*
       * IMPORTANT:
       *
       * Backend route:
       * POST /api/messages/conversations/direct
       *
       * Backend body:
       * { userId: targetUserId }
       */
      const data =
        await apiRequest(
          "/messages/conversations/direct",
          {
            method: "POST",
            body: JSON.stringify({
              userId: friendId,
            }),
          }
        );

      const conversation =
        data?.conversation ||
        data?.data;

      if (!conversation) {
        throw new Error(
          "Conversation was not returned by the server."
        );
      }

      const normalized =
        normalizeConversation(
          conversation,
          currentUserId
        );

      setConversations(
        (previous) => {
          const exists =
            previous.some(
              (item) =>
                item.id ===
                normalized.id
            );

          if (exists) {
            return previous.map(
              (item) =>
                item.id ===
                normalized.id
                  ? normalized
                  : item
            );
          }

          return [
            normalized,
            ...previous,
          ];
        }
      );

      setSelectedConversation(
        normalized
      );

      setShowNewConversation(false);
      setShowMobileChat(true);

      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);

      return normalized;
    };

  // ----------------------------------------------------------
  // SEND MESSAGE
  // ----------------------------------------------------------

  const handleSendMessage =
    async (event) => {
      event?.preventDefault();

      const content =
        messageText.trim();

      if (
        !content ||
        !selectedConversation?.id ||
        sending
      ) {
        return;
      }

      setSending(true);
      setMessageError("");

      try {
        const data =
          await apiRequest(
            "/messages",
            {
              method: "POST",
              body: JSON.stringify({
                conversationId:
                  selectedConversation.id,
                content,
                type: "text",
              }),
            }
          );

        const newMessage =
          data?.message ||
          data?.data;

        if (!newMessage) {
          throw new Error(
            "Server did not return the sent message."
          );
        }

        setMessages(
          (previous) => [
            ...previous,
            newMessage,
          ]
        );

        setMessageText("");

        // Update conversation preview.
        setConversations(
          (previous) =>
            previous.map(
              (conversation) =>
                conversation.id ===
                selectedConversation.id
                  ? {
                      ...conversation,
                      lastMessage:
                        newMessage,
                      lastMessageText:
                        newMessage.content ||
                        content,
                      lastMessageAt:
                        newMessage.createdAt ||
                        new Date().toISOString(),
                    }
                  : conversation
            )
        );

        setTimeout(() => {
          inputRef.current?.focus();
        }, 50);
      } catch (error) {
        console.error(
          "Send message failed:",
          error
        );

        setMessageError(
          error.message ||
            "Unable to send message."
        );
      } finally {
        setSending(false);
      }
    };

  // ----------------------------------------------------------
  // ENTER TO SEND
  // ----------------------------------------------------------

  const handleComposerKeyDown =
    (event) => {
      if (
        event.key === "Enter" &&
        !event.shiftKey
      ) {
        event.preventDefault();

        handleSendMessage();
      }
    };

  // ----------------------------------------------------------
  // DELETE MESSAGE
  // ----------------------------------------------------------

  const deleteMessage =
    async (messageId) => {
      if (!messageId) return;

      const confirmed =
        window.confirm(
          "Delete this message for everyone?"
        );

      if (!confirmed) return;

      try {
        const data =
          await apiRequest(
            `/messages/${messageId}/everyone`,
            {
              method: "DELETE",
            }
          );

        const updated =
          data?.message;

        setMessages(
          (previous) =>
            previous.map(
              (message) =>
                getId(message) ===
                messageId
                  ? updated || {
                      ...message,
                      content: "",
                      deletedForEveryone:
                        true,
                    }
                  : message
            )
        );
      } catch (error) {
        console.error(
          "Delete message failed:",
          error
        );

        setMessageError(
          error.message ||
            "Unable to delete message."
        );
      }
    };

  // ----------------------------------------------------------
  // EDIT MESSAGE
  // ----------------------------------------------------------

  const startEditing =
    (message) => {
      setEditingMessageId(
        getId(message)
      );

      setEditingText(
        message?.content || ""
      );
    };

  const cancelEditing =
    () => {
      setEditingMessageId(null);
      setEditingText("");
    };

  const saveEdit =
    async () => {
      const content =
        editingText.trim();

      if (
        !editingMessageId ||
        !content
      ) {
        return;
      }

      try {
        const data =
          await apiRequest(
            `/messages/${editingMessageId}`,
            {
              method: "PATCH",
              body: JSON.stringify({
                content,
              }),
            }
          );

        const updated =
          data?.message;

        if (!updated) {
          throw new Error(
            "Updated message was not returned."
          );
        }

        setMessages(
          (previous) =>
            previous.map(
              (message) =>
                getId(message) ===
                editingMessageId
                  ? updated
                  : message
            )
        );

        cancelEditing();
      } catch (error) {
        console.error(
          "Edit message failed:",
          error
        );

        setMessageError(
          error.message ||
            "Unable to edit message."
        );
      }
    };

  // ----------------------------------------------------------
  // REACTION
  // ----------------------------------------------------------

  const reactToMessage =
    async (
      messageId,
      emoji
    ) => {
      try {
        const data =
          await apiRequest(
            `/messages/${messageId}/reaction`,
            {
              method: "POST",
              body: JSON.stringify({
                emoji,
              }),
            }
          );

        const updated =
          data?.message;

        if (!updated) return;

        setMessages(
          (previous) =>
            previous.map(
              (message) =>
                getId(message) ===
                messageId
                  ? updated
                  : message
            )
        );
      } catch (error) {
        console.error(
          "Reaction failed:",
          error
        );
      }
    };

  // ----------------------------------------------------------
  // FILTERED CONVERSATIONS
  // ----------------------------------------------------------

  const filteredConversations =
    useMemo(() => {
      let list =
        [...conversations];

      if (
        activeSection ===
        "unread"
      ) {
        list = list.filter(
          (conversation) =>
            conversation.unreadCount >
            0
        );
      }

      if (searchText.trim()) {
        const query =
          searchText
            .trim()
            .toLowerCase();

        list = list.filter(
          (conversation) => {
            const name =
              conversation.title ||
              "";

            const username =
              conversation
                .otherUser
                ?.username || "";

            const preview =
              conversation.lastMessageText ||
              "";

            return (
              name
                .toLowerCase()
                .includes(query) ||
              username
                .toLowerCase()
                .includes(query) ||
              preview
                .toLowerCase()
                .includes(query)
            );
          }
        );
      }

      return list.sort(
        (a, b) => {
          const aDate =
            new Date(
              a.lastMessageAt || 0
            ).getTime();

          const bDate =
            new Date(
              b.lastMessageAt || 0
            ).getTime();

          return bDate - aDate;
        }
      );
    }, [
      conversations,
      activeSection,
      searchText,
    ]);

  // ----------------------------------------------------------
  // MODAL FRIEND SELECT
  // ----------------------------------------------------------

  const handleFriendSelect =
    async (friend) => {
      try {
        setPageError("");

        await createConversation(
          friend
        );
      } catch (error) {
        console.error(
          "Create conversation failed:",
          error
        );

        setPageError(
          error.message ||
            "Unable to create conversation."
        );
      }
    };

  // ----------------------------------------------------------
  // MESSAGE GROUPING
  // ----------------------------------------------------------

  const renderMessage =
    (message) => {
      const messageId =
        getId(message);

      const senderId =
        getId(message?.sender);

      const isMine =
        String(senderId) ===
        String(currentUserId);

      const deleted =
        Boolean(
          message?.deletedForEveryone
        );

      const editing =
        editingMessageId ===
        messageId;

      return (
        <div
          key={
            messageId ||
            `${message?.createdAt}-${Math.random()}`
          }
          className={`conexa-message-row ${
            isMine
              ? "mine"
              : "theirs"
          }`}
        >
          {!isMine && (
            <div className="conexa-message-avatar">
              {message?.sender
                ?.avatar ? (
                <img
                  src={
                    message.sender
                      .avatar
                  }
                  alt=""
                />
              ) : (
                getInitials(
                  getName(
                    message?.sender
                  )
                )
              )}
            </div>
          )}

          <div className="conexa-message-content">
            {!isMine && (
              <div className="conexa-message-sender">
                {getName(
                  message?.sender
                )}
              </div>
            )}

            {editing ? (
              <div className="conexa-edit-box">
                <textarea
                  value={
                    editingText
                  }
                  onChange={(event) =>
                    setEditingText(
                      event.target.value
                    )
                  }
                  autoFocus
                />

                <div className="conexa-edit-actions">
                  <button
                    type="button"
                    onClick={
                      cancelEditing
                    }
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={
                      saveEdit
                    }
                  >
                    Save
                  </button>
                </div>
              </div>
            ) : (
              <div
                className={`conexa-message-bubble ${
                  isMine
                    ? "mine"
                    : "theirs"
                } ${
                  deleted
                    ? "deleted"
                    : ""
                }`}
              >
                {deleted
                  ? "This message was deleted"
                  : message?.content}
              </div>
            )}

            <div className="conexa-message-meta">
              <span>
                {formatTime(
                  message?.createdAt
                )}
              </span>

              {message?.edited &&
                !deleted && (
                  <span>
                    edited
                  </span>
                )}

              {isMine && (
                <span>
                  {Array.isArray(
                    message?.readBy
                  ) &&
                  message.readBy.length >
                    1
                    ? "✓✓"
                    : "✓"}
                </span>
              )}
            </div>

            {!editing &&
              !deleted && (
                <div className="conexa-message-actions">
                  <button
                    type="button"
                    onClick={() =>
                      reactToMessage(
                        messageId,
                        "❤️"
                      )
                    }
                  >
                    ❤️
                  </button>

                  {isMine && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          startEditing(
                            message
                          )
                        }
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          deleteMessage(
                            messageId
                          )
                        }
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              )}
          </div>
        </div>
      );
    };

  // ----------------------------------------------------------
  // EMPTY SECTION
  // ----------------------------------------------------------

  const renderSectionEmpty =
    () => {
      const labels = {
        unread:
          "You have no unread conversations.",
        groups:
          "Group conversations will appear here.",
        pinned:
          "Pinned conversations will appear here.",
        calls:
          "Your calls will appear here.",
      };

      return (
        <div className="conexa-section-empty">
          <div className="conexa-section-empty-icon">
            💬
          </div>

          <h3>
            {labels[
              activeSection
            ] ||
              "Nothing here yet"}
          </h3>

          <p>
            Start a new conversation
            to see it here.
          </p>
        </div>
      );
    };

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <div className="conexa-messages-page">
      {/* ======================================================
          SIDEBAR
      ====================================================== */}

      <aside
        className={`conexa-chat-sidebar ${
          showMobileChat
            ? "mobile-hidden"
            : ""
        }`}
      >
        <div className="conexa-sidebar-header">
          <div>
            <h1>Messages</h1>

            <span>
              {conversations.length}{" "}
              conversation
              {conversations.length ===
              1
                ? ""
                : "s"}
            </span>
          </div>

          <button
            type="button"
            className="conexa-new-chat-button"
            onClick={() =>
              setShowNewConversation(
                true
              )
            }
            title="New conversation"
          >
            +
          </button>
        </div>

        {/* SEARCH */}

        <div className="conexa-chat-search">
          <span>⌕</span>

          <input
            type="text"
            value={searchText}
            onChange={(event) =>
              setSearchText(
                event.target.value
              )
            }
            placeholder="Search messages..."
          />

          {searchText && (
            <button
              type="button"
              onClick={() =>
                setSearchText("")
              }
            >
              ×
            </button>
          )}
        </div>

        {/* SECTIONS */}

        <div className="conexa-message-tabs">
          <button
            type="button"
            className={
              activeSection === "all"
                ? "active"
                : ""
            }
            onClick={() =>
              setActiveSection(
                "all"
              )
            }
          >
            All
          </button>

          <button
            type="button"
            className={
              activeSection ===
              "unread"
                ? "active"
                : ""
            }
            onClick={() =>
              setActiveSection(
                "unread"
              )
            }
          >
            Unread
          </button>
        </div>

        {/* QUICK ACTIONS */}

        <div className="conexa-quick-actions">
          <button
            type="button"
            onClick={() =>
              setShowNewConversation(
                true
              )
            }
          >
            <span>👥</span>
            Friends
          </button>

          <button
            type="button"
            onClick={() =>
              setShowNewConversation(
                true
              )
            }
          >
            <span>＋</span>
            Add
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveSection(
                "groups"
              )
            }
          >
            <span>👨‍👩‍👧</span>
            Groups
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveSection(
                "calls"
              )
            }
          >
            <span>📞</span>
            Calls
          </button>
        </div>

        {/* CONVERSATIONS */}

        <div className="conexa-conversation-list">
          {loadingConversations ? (
            <div className="conexa-loading-state">
              <div className="conexa-spinner" />
              <span>
                Loading conversations...
              </span>
            </div>
          ) : activeSection ===
              "groups" ||
            activeSection ===
              "pinned" ||
            activeSection ===
              "calls" ? (
            renderSectionEmpty()
          ) : filteredConversations.length ===
            0 ? (
            <div className="conexa-empty-conversations">
              <div className="conexa-empty-icon">
                💬
              </div>

              <h3>
                No conversations
              </h3>

              <p>
                Start chatting with
                one of your friends.
              </p>

              <button
                type="button"
                onClick={() =>
                  setShowNewConversation(
                    true
                  )
                }
              >
                Start a conversation
              </button>
            </div>
          ) : (
            filteredConversations.map(
              (conversation) => {
                const active =
                  selectedConversation?.id ===
                  conversation.id;

                return (
                  <button
                    type="button"
                    key={
                      conversation.id
                    }
                    className={`conexa-conversation-item ${
                      active
                        ? "active"
                        : ""
                    }`}
                    onClick={() =>
                      handleSelectConversation(
                        conversation
                      )
                    }
                  >
                    <div className="conexa-conversation-avatar">
                      {conversation
                        .avatar ? (
                        <img
                          src={
                            conversation.avatar
                          }
                          alt=""
                        />
                      ) : (
                        getInitials(
                          conversation.title
                        )
                      )}
                    </div>

                    <div className="conexa-conversation-info">
                      <div className="conexa-conversation-top">
                        <strong>
                          {
                            conversation.title
                          }
                        </strong>

                        <time>
                          {formatConversationTime(
                            conversation.lastMessageAt
                          )}
                        </time>
                      </div>

                      <div className="conexa-conversation-bottom">
                        <span>
                          {
                            conversation.lastMessageText
                          }
                        </span>

                        {conversation.unreadCount >
                          0 && (
                          <b>
                            {
                              conversation.unreadCount
                            }
                          </b>
                        )}
                      </div>
                    </div>
                  </button>
                );
              }
            )
          )}
        </div>
      </aside>

      {/* ======================================================
          CHAT
      ====================================================== */}

      <main
        className={`conexa-chat-main ${
          !showMobileChat
            ? "mobile-empty"
            : ""
        }`}
      >
        {!selectedConversation ? (
          <div className="conexa-no-chat-selected">
            <div className="conexa-no-chat-icon">
              💬
            </div>

            <h2>
              Welcome to Conexa
            </h2>

            <p>
              Select a conversation
              or start a new chat.
            </p>

            <button
              type="button"
              onClick={() =>
                setShowNewConversation(
                  true
                )
              }
            >
              Start new conversation
            </button>
          </div>
        ) : (
          <>
            {/* CHAT HEADER */}

            <header className="conexa-chat-header">
              <div className="conexa-chat-header-left">
                <button
                  type="button"
                  className="conexa-mobile-back"
                  onClick={() =>
                    setShowMobileChat(
                      false
                    )
                  }
                >
                  ←
                </button>

                <div className="conexa-header-avatar">
                  {selectedConversation
                    .avatar ? (
                    <img
                      src={
                        selectedConversation.avatar
                      }
                      alt=""
                    />
                  ) : (
                    getInitials(
                      selectedConversation.title
                    )
                  )}
                </div>

                <div>
                  <h2>
                    {
                      selectedConversation.title
                    }
                  </h2>

                  <span>
                    {selectedConversation
                      .otherUser
                      ?.username
                      ? `@${selectedConversation.otherUser.username}`
                      : "Conexa user"}
                  </span>
                </div>
              </div>

              <div className="conexa-header-actions">
                <button
                  type="button"
                  title="Search"
                >
                  ⌕
                </button>

                <button
                  type="button"
                  title="Call"
                >
                  📞
                </button>

                <button
                  type="button"
                  title="Video call"
                >
                  🎥
                </button>

                <button
                  type="button"
                  title="More"
                >
                  ⋮
                </button>
              </div>
            </header>

            {/* ERROR */}

            {messageError && (
              <div className="conexa-message-error">
                {messageError}

                <button
                  type="button"
                  onClick={() =>
                    setMessageError(
                      ""
                    )
                  }
                >
                  ×
                </button>
              </div>
            )}

            {/* MESSAGES */}

            <section className="conexa-message-area">
              {loadingMessages ? (
                <div className="conexa-loading-messages">
                  <div className="conexa-spinner" />

                  <span>
                    Loading messages...
                  </span>
                </div>
              ) : messages.length ===
                0 ? (
                <div className="conexa-empty-chat">
                  <div className="conexa-empty-chat-avatar">
                    {selectedConversation
                      .avatar ? (
                      <img
                        src={
                          selectedConversation.avatar
                        }
                        alt=""
                      />
                    ) : (
                      getInitials(
                        selectedConversation.title
                      )
                    )}
                  </div>

                  <h3>
                    {
                      selectedConversation.title
                    }
                  </h3>

                  <p>
                    No messages yet.
                    Send the first
                    message.
                  </p>
                </div>
              ) : (
                <div className="conexa-messages-list">
                  {messages.map(
                    renderMessage
                  )}

                  <div
                    ref={
                      messagesEndRef
                    }
                  />
                </div>
              )}
            </section>

            {/* COMPOSER */}

            <form
              className="conexa-composer"
              onSubmit={
                handleSendMessage
              }
            >
              <button
                type="button"
                title="Add attachment"
                className="conexa-composer-icon"
                onClick={() =>
                  alert(
                    "Attachment support will be connected to the Attachment model."
                  )
                }
              >
                ＋
              </button>

              <textarea
                ref={inputRef}
                value={messageText}
                onChange={(event) =>
                  setMessageText(
                    event.target.value
                  )
                }
                onKeyDown={
                  handleComposerKeyDown
                }
                placeholder="Write a message..."
                rows={1}
              />

              <button
                type="button"
                title="Emoji"
                className="conexa-composer-icon"
                onClick={() =>
                  setMessageText(
                    (previous) =>
                      `${previous} 😊`
                  )
                }
              >
                ☺
              </button>

              <button
                type="submit"
                className="conexa-send-button"
                disabled={
                  sending ||
                  !messageText.trim()
                }
              >
                {sending
                  ? "..."
                  : "➤"}
              </button>
            </form>
          </>
        )}
      </main>

      {/* ======================================================
          ERROR
      ====================================================== */}

      {pageError && (
        <div className="conexa-page-error">
          <span>
            {pageError}
          </span>

          <button
            type="button"
            onClick={() =>
              setPageError("")
            }
          >
            ×
          </button>
        </div>
      )}

      {/* ======================================================
          NEW CONVERSATION MODAL
      ====================================================== */}

      {showNewConversation && (
        <NewConversationModal
          friends={friends}
          onSelect={
            handleFriendSelect
          }
          onClose={() =>
            setShowNewConversation(
              false
            )
          }
        />
      )}
    </div>
  );
}

// ============================================================
// NEW CONVERSATION MODAL
// ============================================================

function NewConversationModal({
  friends,
  onSelect,
  onClose,
}) {
  const [tab, setTab] =
    useState("friends");

  const [query, setQuery] =
    useState("");

  const [results, setResults] =
    useState([]);

  const [searching, setSearching] =
    useState(false);

  const [error, setError] =
    useState("");

  const [sent, setSent] =
    useState({});

  const filteredFriends =
    useMemo(() => {
      const value =
        query
          .trim()
          .toLowerCase();

      if (!value) {
        return friends;
      }

      return friends.filter(
        (friend) => {
          const text =
            `${friend?.name || ""} ${
              friend?.username || ""
            } ${
              friend?.email || ""
            }`.toLowerCase();

          return text.includes(
            value
          );
        }
      );
    }, [friends, query]);

  useEffect(() => {
    if (
      tab !== "search" ||
      query.trim().length < 2
    ) {
      setResults([]);
      return;
    }

    const controller =
      new AbortController();

    const timer =
      setTimeout(async () => {
        setSearching(true);
        setError("");

        try {
          const token =
            getToken();

          const response =
            await fetch(
              `${API_URL}/contacts/search?q=${encodeURIComponent(
                query.trim()
              )}`,
              {
                signal:
                  controller.signal,
                headers: {
                  ...(token
                    ? {
                        Authorization:
                          `Bearer ${token}`,
                      }
                    : {}),
                },
              }
            );

          const data =
            await response.json();

          if (!response.ok) {
            throw new Error(
              data?.message ||
                "Search failed."
            );
          }

          setResults(
            Array.isArray(
              data?.users
            )
              ? data.users
              : []
          );
        } catch (error) {
          if (
            error.name ===
            "AbortError"
          ) {
            return;
          }

          console.error(
            "Search error:",
            error
          );

          setError(
            error.message ||
              "Search failed."
          );
        } finally {
          setSearching(false);
        }
      }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, tab]);

  const sendFriendRequest =
    async (user) => {
      const id = getId(user);

      if (!id) return;

      try {
        const token =
          getToken();

        const response =
          await fetch(
            `${API_URL}/contacts/request/${id}`,
            {
              method: "POST",
              headers: {
                "Content-Type":
                  "application/json",
                ...(token
                  ? {
                      Authorization:
                        `Bearer ${token}`,
                    }
                  : {}),
              },
              body: JSON.stringify(
                {}
              ),
            }
          );

        const data =
          await response.json();

        if (!response.ok) {
          throw new Error(
            data?.message ||
              "Unable to send request."
          );
        }

        setSent(
          (previous) => ({
            ...previous,
            [id]: true,
          })
        );
      } catch (error) {
        setError(
          error.message ||
            "Unable to send friend request."
        );
      }
    };

  return (
    <div
      className="conexa-modal-overlay"
      onMouseDown={(event) => {
        if (
          event.target ===
          event.currentTarget
        ) {
          onClose();
        }
      }}
    >
      <div
        className="conexa-new-modal"
        onMouseDown={(event) =>
          event.stopPropagation()
        }
      >
        <div className="conexa-modal-header">
          <div>
            <h2>
              New conversation
            </h2>

            <p>
              Choose a friend or find
              someone on Conexa.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className="conexa-modal-tabs">
          <button
            type="button"
            className={
              tab === "friends"
                ? "active"
                : ""
            }
            onClick={() => {
              setTab("friends");
              setQuery("");
              setResults([]);
              setError("");
            }}
          >
            Friends
          </button>

          <button
            type="button"
            className={
              tab === "search"
                ? "active"
                : ""
            }
            onClick={() => {
              setTab("search");
              setQuery("");
              setResults([]);
              setError("");
            }}
          >
            Find People
          </button>
        </div>

        {(tab === "friends" ||
          tab === "search") && (
          <div className="conexa-modal-search">
            <span>⌕</span>

            <input
              autoFocus
              value={query}
              onChange={(event) =>
                setQuery(
                  event.target.value
                )
              }
              placeholder={
                tab === "friends"
                  ? "Search your friends..."
                  : "Search by name or username..."
              }
            />
          </div>
        )}

        {error && (
          <div className="conexa-modal-error">
            {error}
          </div>
        )}

        <div className="conexa-modal-body">
          {tab === "friends" && (
            <>
              {filteredFriends.length ===
              0 ? (
                <div className="conexa-modal-empty">
                  <div>👥</div>

                  <strong>
                    No friends found
                  </strong>

                  <span>
                    Use Find People to
                    search for Conexa
                    users.
                  </span>
                </div>
              ) : (
                filteredFriends.map(
                  (friend) => {
                    const id =
                      getId(friend);

                    const name =
                      getName(
                        friend
                      );

                    return (
                      <button
                        type="button"
                        key={id}
                        className="conexa-modal-user"
                        onClick={() =>
                          onSelect(
                            friend
                          )
                        }
                      >
                        <div className="conexa-modal-avatar">
                          {friend?.avatar ? (
                            <img
                              src={
                                friend.avatar
                              }
                              alt=""
                            />
                          ) : (
                            getInitials(
                              name
                            )
                          )}
                        </div>

                        <div>
                          <strong>
                            {name}
                          </strong>

                          {friend?.username && (
                            <span>
                              @
                              {
                                friend.username
                              }
                            </span>
                          )}
                        </div>

                        <b>→</b>
                      </button>
                    );
                  }
                )
              )}
            </>
          )}

          {tab === "search" && (
            <>
              {searching ? (
                <div className="conexa-modal-empty">
                  <div className="conexa-spinner" />

                  <strong>
                    Searching...
                  </strong>
                </div>
              ) : query.trim()
                  .length < 2 ? (
                <div className="conexa-modal-empty">
                  <div>🔎</div>

                  <strong>
                    Find people
                  </strong>

                  <span>
                    Type at least 2
                    characters.
                  </span>
                </div>
              ) : results.length ===
                0 ? (
                <div className="conexa-modal-empty">
                  <div>😕</div>

                  <strong>
                    No users found
                  </strong>

                  <span>
                    Try another name
                    or username.
                  </span>
                </div>
              ) : (
                results.map(
                  (person) => {
                    const id =
                      getId(person);

                    const name =
                      getName(
                        person
                      );

                    return (
                      <div
                        key={id}
                        className="conexa-modal-user"
                      >
                        <div className="conexa-modal-avatar">
                          {getInitials(
                            name
                          )}
                        </div>

                        <div className="conexa-modal-user-info">
                          <strong>
                            {name}
                          </strong>

                          {person?.username && (
                            <span>
                              @
                              {
                                person.username
                              }
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          className="conexa-add-friend-button"
                          disabled={
                            Boolean(
                              sent[id]
                            )
                          }
                          onClick={() =>
                            sendFriendRequest(
                              person
                            )
                          }
                        >
                          {sent[id]
                            ? "Sent ✓"
                            : "Add"}
                        </button>
                      </div>
                    );
                  }
                )
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}