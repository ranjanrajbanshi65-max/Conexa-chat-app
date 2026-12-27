
import React from "react";

const getRequestUser = (request) =>
  request?.sender ||
  request?.from ||
  request?.user ||
  request?.requester ||
  request?.contact ||
  {};

const getInitials = (name = "") => {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (!parts.length) {
    return "?";
  }

  return parts.length === 1
    ? parts[0].charAt(0).toUpperCase()
    : (
        parts[0].charAt(0) +
        parts[parts.length - 1].charAt(0)
      ).toUpperCase();
};

const ContactRequest = ({
  request,
  loading = false,
  onAccept,
  onReject,
}) => {
  const user =
    getRequestUser(request);

  const name =
    user?.name ||
    user?.displayName ||
    user?.username ||
    "Unknown User";

  const username = user?.username
    ? `@${user.username}`
    : "";

  const avatar =
    user?.avatar ||
    user?.profileImage ||
    user?.photoURL ||
    user?.image ||
    "";

  const initials =
    getInitials(name);

  return (
    <article className="contact-request">
      <div className="request-user">
        <div className="request-avatar-wrapper">
          {avatar ? (
            <img
              src={avatar}
              alt={name}
              className="request-avatar"
              onError={(event) => {
                event.currentTarget.style.display =
                  "none";

                event.currentTarget.nextElementSibling.style.display =
                  "flex";
              }}
            />
          ) : null}

          <div
            className="request-avatar-fallback"
            style={{
              display: avatar
                ? "none"
                : "flex",
            }}
          >
            {initials}
          </div>
        </div>

        <div className="request-user-info">
          <h3>{name}</h3>

          {username && (
            <p>{username}</p>
          )}

          <span>
            Wants to connect with you
          </span>
        </div>
      </div>

      <div className="request-actions">
        <button
          type="button"
          className="request-button accept"
          onClick={() =>
            onAccept?.(request)
          }
          disabled={loading}
        >
          {loading ? (
            <span className="button-spinner" />
          ) : (
            "✓"
          )}

          <span>Accept</span>
        </button>

        <button
          type="button"
          className="request-button reject"
          onClick={() =>
            onReject?.(request)
          }
          disabled={loading}
        >
          <span>×</span>
          <span>Reject</span>
        </button>
      </div>
    </article>
  );
};

export default ContactRequest;

