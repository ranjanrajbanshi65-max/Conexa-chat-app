import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Activity,
  ArrowRight,
  Bell,
  Bot,
  CheckCircle2,
  ChevronRight,
  Clock3,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Users,
  Video,
  Wifi,
  XCircle,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";

import "./Dashboard.css";

// ============================================================
// API
// ============================================================

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

// ============================================================
// HELPERS
// ============================================================

const getId = (value) => {
  if (!value) {
    return null;
  }

  if (typeof value === "string") {
    return value;
  }

  return value._id || value.id || null;
};

const getDisplayName = (user) => {
  if (!user) {
    return "Unknown User";
  }

  return (
    user.name ||
    user.username ||
    user.email ||
    "Unknown User"
  );
};

const getInitials = (name) => {
  if (!name) {
    return "U";
  }

  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 1) {
    return parts[0]
      .substring(0, 2)
      .toUpperCase();
  }

  return (
    parts[0][0] +
    parts[parts.length - 1][0]
  ).toUpperCase();
};

const formatDate = (dateValue) => {
  if (!dateValue) {
    return "";
  }

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const getConversationTitle = (
  conversation,
  currentUserId
) => {
  if (!conversation) {
    return "Conversation";
  }

  if (conversation.name) {
    return conversation.name;
  }

  const participants =
    conversation.participants || [];

  const otherParticipant =
    participants.find(
      (participant) =>
        getId(participant) !== currentUserId
    ) || participants[0];

  return getDisplayName(otherParticipant);
};

const getConversationAvatar = (
  conversation,
  currentUserId
) => {
  const participants =
    conversation?.participants || [];

  const otherParticipant =
    participants.find(
      (participant) =>
        getId(participant) !== currentUserId
    ) || participants[0];

  return otherParticipant?.avatar || "";
};

// ============================================================
// STAT CARD
// ============================================================

function StatCard({
  icon: Icon,
  title,
  value,
  description,
  onClick,
  accent = "blue",
}) {
  return (
    <button
      type="button"
      className={`dashboard-stat-card accent-${accent}`}
      onClick={onClick}
    >
      <div className="dashboard-stat-top">
        <div className="dashboard-stat-icon">
          <Icon size={21} strokeWidth={2} />
        </div>

        <ChevronRight
          className="dashboard-stat-arrow"
          size={18}
        />
      </div>

      <div className="dashboard-stat-value">
        {value}
      </div>

      <div className="dashboard-stat-title">
        {title}
      </div>

      <div className="dashboard-stat-description">
        {description}
      </div>
    </button>
  );
}

// ============================================================
// AVATAR
// ============================================================

function UserAvatar({
  name,
  avatar,
  online = false,
  size = "medium",
}) {
  return (
    <div
      className={`dashboard-avatar dashboard-avatar-${size}`}
    >
      {avatar ? (
        <img
          src={avatar}
          alt={name}
          onError={(event) => {
            event.currentTarget.style.display =
              "none";
          }}
        />
      ) : (
        <span>
          {getInitials(name)}
        </span>
      )}

      {online && (
        <span className="dashboard-online-dot" />
      )}
    </div>
  );
}

// ============================================================
// EMPTY STATE
// ============================================================

function EmptyState({
  icon: Icon,
  title,
  description,
  buttonText,
  onClick,
}) {
  return (
    <div className="dashboard-empty-state">
      <div className="dashboard-empty-icon">
        <Icon size={24} />
      </div>

      <h3>{title}</h3>

      <p>{description}</p>

      {buttonText && onClick && (
        <button
          type="button"
          className="dashboard-outline-button"
          onClick={onClick}
        >
          {buttonText}
        </button>
      )}
    </div>
  );
}

// ============================================================
// MAIN DASHBOARD
// ============================================================

export default function Dashboard() {
  const navigate = useNavigate();

  const auth = useAuth();

  const authUser =
    auth?.user ||
    auth?.currentUser ||
    null;

  const currentUserId = getId(authUser);

  const [dashboard, setDashboard] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  // ==========================================================
  // FETCH DASHBOARD
  // ==========================================================

  const fetchDashboard = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setError("");

        const response = await fetch(
          `${API_URL}/dashboard`,
          {
            method: "GET",

            credentials: "include",

            headers: {
              Accept:
                "application/json",
            },
          }
        );

        const contentType =
          response.headers.get(
            "content-type"
          ) || "";

        let result = null;

        if (
          contentType.includes(
            "application/json"
          )
        ) {
          result =
            await response.json();
        } else {
          const text =
            await response.text();

          throw new Error(
            text ||
              "Server returned an invalid response."
          );
        }

        if (!response.ok) {
          throw new Error(
            result?.message ||
              "Failed to load dashboard."
          );
        }

        if (!result?.success) {
          throw new Error(
            result?.message ||
              "Dashboard data could not be loaded."
          );
        }

        setDashboard(
          result.data || null
        );
      } catch (requestError) {
        console.error(
          "Dashboard request error:",
          requestError
        );

        setError(
          requestError.message ||
            "Unable to load dashboard."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  // ==========================================================
  // INITIAL LOAD
  // ==========================================================

  useEffect(() => {
    fetchDashboard(false);
  }, [fetchDashboard]);

  // ==========================================================
  // DATA
  // ==========================================================

  const user =
    dashboard?.user ||
    authUser ||
    {};

  const stats =
    dashboard?.stats || {};

  const conversations =
    dashboard?.recentConversations ||
    [];

  const activities =
    dashboard?.recentActivity ||
    [];

  const userName =
    getDisplayName(user);

  const onlineContacts =
    Number(
      stats.onlineContacts || 0
    );

  const totalContacts =
    Number(
      stats.totalContacts || 0
    );

  const onlinePercentage = useMemo(() => {
    if (!totalContacts) {
      return 0;
    }

    return Math.round(
      (onlineContacts /
        totalContacts) *
        100
    );
  }, [
    onlineContacts,
    totalContacts,
  ]);

  // ==========================================================
  // QUICK ACTIONS
  // ==========================================================

  const quickActions = [
    {
      id: "messages",
      icon: MessageCircle,
      title: "Messages",
      description:
        "Open your conversations",
      path: "/messages",
    },
    {
      id: "contacts",
      icon: Users,
      title: "Contacts",
      description:
        "Manage your contacts",
      path: "/contacts",
    },
    {
      id: "calls",
      icon: Phone,
      title: "Calls",
      description:
        "View calls and history",
      path: "/calls",
    },
    {
      id: "search",
      icon: Search,
      title: "Search",
      description:
        "Find people and content",
      path: "/search",
    },
  ];

  // ==========================================================
  // LOADING
  // ==========================================================

  if (loading) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-loading">
          <div className="dashboard-spinner">
            <RefreshCw size={24} />
          </div>

          <h2>
            Loading your dashboard...
          </h2>

          <p>
            Preparing your Conexa workspace.
          </p>
        </div>
      </main>
    );
  }

  // ==========================================================
  // ERROR
  // ==========================================================

  if (error && !dashboard) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-error">
          <div className="dashboard-error-icon">
            <XCircle size={28} />
          </div>

          <h2>
            Dashboard could not load
          </h2>

          <p>{error}</p>

          <button
            type="button"
            className="dashboard-primary-button"
            onClick={() =>
              fetchDashboard(false)
            }
          >
            <RefreshCw size={18} />
            Try Again
          </button>
        </div>
      </main>
    );
  }

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <main className="dashboard-page">
      <div className="dashboard-container">
        {/* ====================================================
            HEADER
        ==================================================== */}

        <header className="dashboard-header">
          <div className="dashboard-header-content">
            <div>
              <div className="dashboard-eyebrow">
                <Sparkles size={15} />
                Conexa Workspace
              </div>

              <h1>
                Welcome back,{" "}
                {userName}
              </h1>

              <p>
                Stay connected and keep
                your conversations moving.
              </p>
            </div>

            <div className="dashboard-header-actions">
              <button
                type="button"
                className="dashboard-icon-button"
                title="Refresh dashboard"
                onClick={() =>
                  fetchDashboard(true)
                }
                disabled={refreshing}
              >
                <RefreshCw
                  size={19}
                  className={
                    refreshing
                      ? "dashboard-spin"
                      : ""
                  }
                />
              </button>

              <button
                type="button"
                className="dashboard-icon-button"
                title="Notifications"
                onClick={() =>
                  navigate(
                    "/notifications"
                  )
                }
              >
                <Bell size={19} />

                {Number(
                  stats.unreadNotifications ||
                    0
                ) > 0 && (
                  <span className="dashboard-notification-badge">
                    {stats.unreadNotifications >
                    99
                      ? "99+"
                      : stats.unreadNotifications}
                  </span>
                )}
              </button>

              <button
                type="button"
                className="dashboard-profile-button"
                onClick={() =>
                  navigate("/profile")
                }
              >
                <UserAvatar
                  name={userName}
                  avatar={user.avatar}
                  online={Boolean(
                    user.online
                  )}
                  size="small"
                />

                <span>
                  {userName}
                </span>
              </button>
            </div>
          </div>
        </header>

        {/* ====================================================
            ERROR NOTICE
        ==================================================== */}

        {error && (
          <div className="dashboard-inline-error">
            <XCircle size={18} />
            <span>{error}</span>

            <button
              type="button"
              onClick={() =>
                fetchDashboard(true)
              }
            >
              Retry
            </button>
          </div>
        )}

        {/* ====================================================
            STATS
        ==================================================== */}

        <section className="dashboard-stats-grid">
          <StatCard
            icon={Users}
            title="Contacts"
            value={
              stats.totalContacts || 0
            }
            description={`${onlineContacts} online now`}
            accent="blue"
            onClick={() =>
              navigate("/contacts")
            }
          />

          <StatCard
            icon={MessageCircle}
            title="Conversations"
            value={
              stats.totalConversations ||
              0
            }
            description="Your active chats"
            accent="violet"
            onClick={() =>
              navigate("/messages")
            }
          />

          <StatCard
            icon={Users}
            title="Groups"
            value={
              stats.totalGroups || 0
            }
            description="Groups you belong to"
            accent="green"
            onClick={() =>
              navigate("/groups")
            }
          />

          <StatCard
            icon={Phone}
            title="Calls"
            value={
              stats.totalCalls || 0
            }
            description="Your call activity"
            accent="orange"
            onClick={() =>
              navigate("/calls")
            }
          />
        </section>

        {/* ====================================================
            MAIN GRID
        ==================================================== */}

        <section className="dashboard-main-grid">
          {/* ==================================================
              RECENT CONVERSATIONS
          ================================================== */}

          <div className="dashboard-card dashboard-conversations-card">
            <div className="dashboard-card-header">
              <div>
                <span className="dashboard-card-label">
                  Communication
                </span>

                <h2>
                  Recent conversations
                </h2>
              </div>

              <button
                type="button"
                className="dashboard-card-link"
                onClick={() =>
                  navigate("/messages")
                }
              >
                View all
                <ArrowRight size={16} />
              </button>
            </div>

            {conversations.length ===
            0 ? (
              <EmptyState
                icon={MessageCircle}
                title="No conversations yet"
                description="Start a conversation with one of your contacts."
                buttonText="Open Messages"
                onClick={() =>
                  navigate("/messages")
                }
              />
            ) : (
              <div className="dashboard-conversation-list">
                {conversations.map(
                  (
                    conversation,
                    index
                  ) => {
                    const id =
                      getId(
                        conversation
                      ) ||
                      `conversation-${index}`;

                    const title =
                      getConversationTitle(
                        conversation,
                        currentUserId
                      );

                    const avatar =
                      getConversationAvatar(
                        conversation,
                        currentUserId
                      );

                    const participants =
                      conversation.participants ||
                      [];

                    const otherParticipant =
                      participants.find(
                        (participant) =>
                          getId(
                            participant
                          ) !==
                          currentUserId
                      );

                    const lastMessage =
                      conversation.lastMessage;

                    return (
                      <button
                        key={id}
                        type="button"
                        className="dashboard-conversation-item"
                        onClick={() =>
                          navigate(
                            `/messages?conversation=${id}`
                          )
                        }
                      >
                        <UserAvatar
                          name={title}
                          avatar={avatar}
                          online={Boolean(
                            otherParticipant?.online
                          )}
                          size="medium"
                        />

                        <div className="dashboard-conversation-content">
                          <div className="dashboard-conversation-top">
                            <strong>
                              {title}
                            </strong>

                            <span>
                              {formatDate(
                                lastMessage?.createdAt ||
                                  conversation.updatedAt
                              )}
                            </span>
                          </div>

                          <p>
                            {lastMessage?.content ||
                              "No messages yet."}
                          </p>
                        </div>

                        <ChevronRight
                          size={17}
                          className="dashboard-conversation-chevron"
                        />
                      </button>
                    );
                  }
                )}
              </div>
            )}
          </div>

          {/* ==================================================
              QUICK ACTIONS
          ================================================== */}

          <div className="dashboard-card">
            <div className="dashboard-card-header">
              <div>
                <span className="dashboard-card-label">
                  Shortcuts
                </span>

                <h2>
                  Quick actions
                </h2>
              </div>
            </div>

            <div className="dashboard-quick-actions">
              {quickActions.map(
                (action) => {
                  const Icon =
                    action.icon;

                  return (
                    <button
                      key={action.id}
                      type="button"
                      className="dashboard-quick-action"
                      onClick={() =>
                        navigate(
                          action.path
                        )
                      }
                    >
                      <div className="dashboard-quick-icon">
                        <Icon size={19} />
                      </div>

                      <div>
                        <strong>
                          {action.title}
                        </strong>

                        <span>
                          {
                            action.description
                          }
                        </span>
                      </div>

                      <ArrowRight
                        size={16}
                      />
                    </button>
                  );
                }
              )}
            </div>
          </div>
        </section>

        {/* ====================================================
            SECOND GRID
        ==================================================== */}

        <section className="dashboard-secondary-grid">
          {/* ==================================================
              ACTIVITY
          ================================================== */}

          <div className="dashboard-card">
            <div className="dashboard-card-header">
              <div>
                <span className="dashboard-card-label">
                  Timeline
                </span>

                <h2>
                  Recent activity
                </h2>
              </div>

              <Activity
                size={20}
              />
            </div>

            {activities.length ===
            0 ? (
              <EmptyState
                icon={Clock3}
                title="No recent activity"
                description="Your recent messages and calls will appear here."
              />
            ) : (
              <div className="dashboard-activity-list">
                {activities.map(
                  (
                    activity,
                    index
                  ) => {
                    const Icon =
                      activity.type ===
                      "call"
                        ? Phone
                        : MessageCircle;

                    return (
                      <div
                        className="dashboard-activity-item"
                        key={
                          activity.id ||
                          `activity-${index}`
                        }
                      >
                        <div className="dashboard-activity-icon">
                          <Icon
                            size={17}
                          />
                        </div>

                        <div className="dashboard-activity-content">
                          <strong>
                            {
                              activity.title
                            }
                          </strong>

                          <p>
                            {
                              activity.description
                            }
                          </p>
                        </div>

                        <time>
                          {formatDate(
                            activity.date
                          )}
                        </time>
                      </div>
                    );
                  }
                )}
              </div>
            )}
          </div>

          {/* ==================================================
              ONLINE CONTACTS
          ================================================== */}

          <div className="dashboard-card dashboard-online-card">
            <div className="dashboard-card-header">
              <div>
                <span className="dashboard-card-label">
                  Presence
                </span>

                <h2>
                  Contacts online
                </h2>
              </div>

              <Wifi size={20} />
            </div>

            <div className="dashboard-online-summary">
              <div className="dashboard-online-number">
                {onlineContacts}
              </div>

              <div>
                <strong>
                  Online now
                </strong>

                <span>
                  {totalContacts} total
                  contacts
                </span>
              </div>
            </div>

            <div className="dashboard-progress">
              <span
                style={{
                  width: `${Math.min(
                    onlinePercentage,
                    100
                  )}%`,
                }}
              />
            </div>

            <p className="dashboard-online-description">
              {onlineContacts > 0
                ? `${onlineContacts} contact${
                    onlineContacts === 1
                      ? ""
                      : "s"
                  } available to chat right now.`
                : "No contacts are currently online."}
            </p>

            <button
              type="button"
              className="dashboard-outline-button dashboard-full-button"
              onClick={() =>
                navigate("/contacts")
              }
            >
              View Contacts
              <ArrowRight size={16} />
            </button>
          </div>
        </section>

        {/* ====================================================
            CONEXA AI
        ==================================================== */}

        <section className="dashboard-ai-card">
          <div className="dashboard-ai-icon">
            <Bot size={29} />
          </div>

          <div className="dashboard-ai-content">
            <span>
              CONEXA AI
            </span>

            <h2>
              Your intelligent communication assistant
            </h2>

            <p>
              Use Conexa AI to summarize
              conversations, organize tasks,
              search information, and help
              manage your workspace.
            </p>
          </div>

          <button
            type="button"
            className="dashboard-ai-button"
            onClick={() =>
              navigate("/ai")
            }
          >
            Open Conexa AI
            <ArrowRight size={17} />
          </button>
        </section>

        {/* ====================================================
            SUMMARY
        ==================================================== */}

        <section className="dashboard-summary">
          <div className="dashboard-summary-item">
            <MessageCircle size={18} />

            <div>
              <strong>
                {stats.totalMessages ||
                  0}
              </strong>

              <span>
                Messages sent
              </span>
            </div>
          </div>

          <div className="dashboard-summary-item">
            <Bell size={18} />

            <div>
              <strong>
                {stats.unreadNotifications ||
                  0}
              </strong>

              <span>
                Unread notifications
              </span>
            </div>
          </div>

          <div className="dashboard-summary-item">
            <Settings size={18} />

            <div>
              <strong>
                Ready
              </strong>

              <span>
                Workspace status
              </span>
            </div>
          </div>

          <div className="dashboard-summary-item">
            <CheckCircle2 size={18} />

            <div>
              <strong>
                Connected
              </strong>

              <span>
                Conexa services
              </span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}