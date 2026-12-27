import React from "react";

const items = [
  {
    id: "messages",
    icon: "💬",
    label: "Messages",
  },
  {
    id: "friends",
    icon: "👤",
    label: "Friends",
  },
  {
    id: "groups",
    icon: "👥",
    label: "Groups",
  },
  {
    id: "calls",
    icon: "📞",
    label: "Calls",
  },
];

export default function MessageSidebar({
  activeSection,
  onSectionChange,
  unreadCount = 0,
}) {
  const changeSection = (section) => {
    if (typeof onSectionChange === "function") {
      onSectionChange(section);
    }
  };

  return (
    <aside className="message-sidebar">
      {/* BRAND */}
      <div className="message-sidebar-brand">
        C
      </div>

      {/* MAIN NAVIGATION */}
      <nav className="message-sidebar-nav">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={
              activeSection === item.id
                ? "active"
                : ""
            }
            onClick={() =>
              changeSection(item.id)
            }
            title={item.label}
            aria-label={item.label}
          >
            <span className="sidebar-icon">
              {item.icon}
            </span>

            {item.id === "messages" &&
              unreadCount > 0 && (
                <span className="sidebar-unread-badge">
                  {unreadCount > 99
                    ? "99+"
                    : unreadCount}
                </span>
              )}

            <span className="sidebar-tooltip">
              {item.label}
            </span>
          </button>
        ))}

        {/* UNREAD */}
        <button
          type="button"
          className={
            activeSection === "unread"
              ? "active"
              : ""
          }
          onClick={() =>
            changeSection("unread")
          }
          title="Unread messages"
          aria-label="Unread messages"
        >
          <span className="sidebar-icon">
            🔵
          </span>

          {unreadCount > 0 && (
            <span className="sidebar-unread-badge">
              {unreadCount > 99
                ? "99+"
                : unreadCount}
            </span>
          )}

          <span className="sidebar-tooltip">
            Unread
          </span>
        </button>

        {/* PINNED */}
        <button
          type="button"
          className={
            activeSection === "pinned"
              ? "active"
              : ""
          }
          onClick={() =>
            changeSection("pinned")
          }
          title="Pinned messages"
          aria-label="Pinned messages"
        >
          <span className="sidebar-icon">
            📌
          </span>

          <span className="sidebar-tooltip">
            Pinned
          </span>
        </button>
      </nav>

      {/* BOTTOM */}
      <div className="message-sidebar-bottom">
        <button
          type="button"
          className={
            activeSection ===
            "notifications"
              ? "active"
              : ""
          }
          onClick={() =>
            changeSection(
              "notifications"
            )
          }
          title="Notifications"
          aria-label="Notifications"
        >
          <span className="sidebar-icon">
            🔔
          </span>

          <span className="sidebar-tooltip">
            Notifications
          </span>
        </button>

        {/* ADD FRIEND */}
        <button
          type="button"
          className="sidebar-add-friend"
          onClick={() =>
            changeSection(
              "add-friend"
            )
          }
          title="Add friend"
          aria-label="Add friend"
        >
          <span className="sidebar-icon">
            ＋
          </span>

          <span className="sidebar-tooltip">
            Add Friend
          </span>
        </button>
      </div>
    </aside>
  );
}