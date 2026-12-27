
import React, { useRef } from "react";

const getUserId = (user) =>
  user?._id ||
  user?.id ||
  null;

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

const ContactSearch = ({
  value = "",
  onChange,
  results = [],
  loading = false,
  onAdd,
  addingUserId = null,
}) => {
  const inputRef =
    useRef(null);

  const handleClear = () => {
    onChange?.("");
    inputRef.current?.focus();
  };

  return (
    <div className="contact-search">
      <div className="contact-search-box">
        <span className="contact-search-icon">
          🔍
        </span>

        <input
          ref={inputRef}
          type="search"
          value={value}
          onChange={(event) =>
            onChange?.(
              event.target.value
            )
          }
          placeholder="Search people by name or username..."
          className="contact-search-input"
          autoComplete="off"
        />

        {value && (
          <button
            type="button"
            className="contact-search-clear"
            onClick={handleClear}
            aria-label="Clear search"
          >
            ×
          </button>
        )}

        {loading && (
          <span className="contact-search-spinner" />
        )}
      </div>

      {value.trim() && (
        <div className="contact-search-results">
          {loading ? (
            <div className="search-state">
              <span className="button-spinner" />
              <span>
                Searching...
              </span>
            </div>
          ) : results.length === 0 ? (
            <div className="search-state empty">
              <span>🔎</span>

              <div>
                <strong>
                  No users found
                </strong>

                <p>
                  Try a different name
                  or username.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="search-results-header">
                <span>
                  Search results
                </span>

                <strong>
                  {results.length}
                </strong>
              </div>

              <div className="search-results-list">
                {results.map((user) => {
                  const userId =
                    getUserId(user);

                  const name =
                    user?.name ||
                    user?.displayName ||
                    user?.username ||
                    "Unknown User";

                  const username =
                    user?.username
                      ? `@${user.username}`
                      : "";

                  const avatar =
                    user?.avatar ||
                    user?.profileImage ||
                    user?.photoURL ||
                    user?.image ||
                    "";

                  const relationship =
                    user?.relationship ||
                    user?.contactStatus ||
                    "";

                  const isPending =
                    relationship ===
                      "pending" ||
                    relationship ===
                      "requested";

                  const isAccepted =
                    relationship ===
                      "accepted" ||
                    relationship ===
                      "friends" ||
                    relationship ===
                      "contact";

                  const isSelf =
                    userId &&
                    String(userId) ===
                      String(
                        user?.currentUserId
                      );

                  return (
                    <div
                      key={userId || name}
                      className="search-result-item"
                    >
                      <div className="search-result-user">
                        <div className="search-result-avatar">
                          {avatar ? (
                            <img
                              src={avatar}
                              alt={name}
                            />
                          ) : (
                            getInitials(name)
                          )}
                        </div>

                        <div className="search-result-info">
                          <strong>
                            {name}
                          </strong>

                          {username && (
                            <span>
                              {username}
                            </span>
                          )}
                        </div>
                      </div>

                      {isSelf ? (
                        <span className="relationship-label">
                          You
                        </span>
                      ) : isAccepted ? (
                        <span className="relationship-label accepted">
                          ✓ Connected
                        </span>
                      ) : isPending ? (
                        <span className="relationship-label pending">
                          Pending
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="search-add-button"
                          onClick={() =>
                            onAdd?.(user)
                          }
                          disabled={
                            !userId ||
                            addingUserId ===
                              String(userId)
                          }
                        >
                          {addingUserId ===
                          String(userId) ? (
                            <>
                              <span className="button-spinner" />
                              Sending
                            </>
                          ) : (
                            <>
                              <span>
                                +
                              </span>
                              Add
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default ContactSearch;

