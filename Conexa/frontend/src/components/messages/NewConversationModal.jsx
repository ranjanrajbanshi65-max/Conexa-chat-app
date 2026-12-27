import React, {
  useEffect,
  useState,
} from "react";

import {
  X,
  Search,
  UserPlus,
  Check,
  Facebook,
  Instagram,
  ExternalLink,
  MessageCircle,
} from "lucide-react";

const rawApiUrl =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

const API_URL = rawApiUrl
  .replace(/\/+$/, "")
  .endsWith("/api")
  ? rawApiUrl.replace(/\/+$/, "")
  : `${rawApiUrl.replace(
      /\/+$/,
      ""
    )}/api`;

const getToken = () =>
  localStorage.getItem("token") ||
  localStorage.getItem("accessToken") ||
  localStorage.getItem("conexaToken") ||
  "";

const getUserId = (user) =>
  user?._id ||
  user?.id ||
  user?.userId ||
  "";

const getName = (user) =>
  user?.name ||
  user?.username ||
  "User";

const initials = (
  name = "User"
) => {
  const value =
    String(name).trim();

  if (!value) return "U";

  return value
    .split(/\s+/)
    .filter(Boolean)
    .map(
      (part) =>
        part[0] || ""
    )
    .join("")
    .slice(0, 2)
    .toUpperCase();
};

export default function NewConversationModal({
  friends = [],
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

  const [sentTo, setSentTo] =
    useState({});

  const [error, setError] =
    useState("");

  const [copied, setCopied] =
    useState(false);

  const filteredFriends =
    friends.filter((friend) => {
      const text =
        `${friend?.name || ""} ${
          friend?.username || ""
        } ${friend?.email || ""}`.toLowerCase();

      return text.includes(
        query.toLowerCase()
      );
    });

  const searchUsers =
    async (value) => {
      const searchValue =
        value.trim();

      if (
        searchValue.length < 2
      ) {
        setResults([]);
        return;
      }

      setSearching(true);
      setError("");

      try {
        const token =
          getToken();

        const response =
          await fetch(
            `${API_URL}/contacts/search?q=${encodeURIComponent(
              searchValue
            )}`,
            {
              headers: {
                ...(token
                  ? {
                      Authorization: `Bearer ${token}`,
                    }
                  : {}),
              },
            }
          );

        let data = null;

        try {
          data =
            await response.json();
        } catch {
          data = null;
        }

        if (!response.ok) {
          throw new Error(
            data?.message ||
              `Search failed (${response.status})`
          );
        }

        const users =
          Array.isArray(
            data?.users
          )
            ? data.users
            : Array.isArray(
                data?.results
              )
            ? data.results
            : [];

        setResults(users);
      } catch (searchError) {
        console.error(
          "User search error:",
          searchError
        );

        setResults([]);

        setError(
          searchError.message ||
            "Unable to search users."
        );
      } finally {
        setSearching(false);
      }
    };

  useEffect(() => {
    if (tab !== "search") {
      return undefined;
    }

    const value =
      query.trim();

    if (value.length < 2) {
      setResults([]);
      return undefined;
    }

    const timer =
      setTimeout(() => {
        searchUsers(value);
      }, 350);

    return () =>
      clearTimeout(timer);
  }, [query, tab]);

  const sendRequest =
    async (userId) => {
      if (!userId) return;

      setError("");

      try {
        const token =
          getToken();

        if (!token) {
          throw new Error(
            "Please login again."
          );
        }

        const response =
          await fetch(
            `${API_URL}/contacts/request/${userId}`,
            {
              method: "POST",
              headers: {
                "Content-Type":
                  "application/json",
                Authorization: `Bearer ${token}`,
              },
            }
          );

        let data = null;

        try {
          data =
            await response.json();
        } catch {
          data = null;
        }

        if (!response.ok) {
          throw new Error(
            data?.message ||
              "Failed to send friend request."
          );
        }

        setSentTo(
          (previous) => ({
            ...previous,
            [userId]: true,
          })
        );
      } catch (requestError) {
        console.error(
          "Friend request error:",
          requestError
        );

        setError(
          requestError.message ||
            "Failed to send friend request."
        );
      }
    };

  const openSocial =
    (network) => {
      const urls = {
        facebook:
          "https://www.facebook.com/",
        instagram:
          "https://www.instagram.com/",
        tiktok:
          "https://www.tiktok.com/",
      };

      const url =
        urls[network];

      if (!url) return;

      window.open(
        url,
        "_blank",
        "noopener,noreferrer"
      );
    };

  const copyInvite =
    async () => {
      try {
        const invite =
          `${window.location.origin}/register`;

        await navigator.clipboard.writeText(
          invite
        );

        setCopied(true);

        setTimeout(
          () =>
            setCopied(false),
          1800
        );
      } catch {
        setError(
          "Unable to copy invite link."
        );
      }
    };

  return (
    <div
      className="modal-overlay"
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
        className="new-conversation-modal"
        role="dialog"
        aria-modal="true"
        onMouseDown={(event) =>
          event.stopPropagation()
        }
      >
        <div className="modal-header">
          <div>
            <h3>
              New Conversation
            </h3>

            <p>
              Choose a friend or find
              someone new on Conexa.
            </p>
          </div>

          <button
            type="button"
            className="modal-close"
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </div>

        <div className="modal-tabs">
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
            👥 Friends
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
            🔎 Find People
          </button>

          <button
            type="button"
            className={
              tab === "social"
                ? "active"
                : ""
            }
            onClick={() => {
              setTab("social");
              setQuery("");
              setResults([]);
              setError("");
            }}
          >
            🌐 Social
          </button>
        </div>

        {(tab === "friends" ||
          tab === "search") && (
          <div className="modal-search-section">
            <div className="modal-search">
              <Search size={17} />

              <input
                autoFocus={
                  tab === "search"
                }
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

              {query && (
                <button
                  type="button"
                  className="modal-search-clear"
                  onClick={() =>
                    setQuery("")
                  }
                >
                  ×
                </button>
              )}
            </div>

            <p className="modal-search-help">
              {tab === "friends"
                ? "Select a friend to open a direct conversation."
                : "Search Conexa users and send a friend request."}
            </p>
          </div>
        )}

        {tab === "social" && (
          <div className="social-connect-area">
            <div className="social-title-icon">
              <MessageCircle
                size={24}
              />
            </div>

            <h4>
              Find people from social
              networks
            </h4>

            <p>
              Open a social platform,
              find the person, and invite
              them to Conexa.
            </p>

            <div className="modal-social-row">
              <button
                type="button"
                className="social-btn facebook"
                onClick={() =>
                  openSocial(
                    "facebook"
                  )
                }
              >
                <Facebook size={17} />
                Facebook
                <ExternalLink
                  size={13}
                />
              </button>

              <button
                type="button"
                className="social-btn instagram"
                onClick={() =>
                  openSocial(
                    "instagram"
                  )
                }
              >
                <Instagram size={17} />
                Instagram
                <ExternalLink
                  size={13}
                />
              </button>

              <button
                type="button"
                className="social-btn tiktok"
                onClick={() =>
                  openSocial(
                    "tiktok"
                  )
                }
              >
                <span className="tiktok-symbol">
                  ♪
                </span>

                TikTok

                <ExternalLink
                  size={13}
                />
              </button>
            </div>

            <div className="invite-box">
              <div>
                <strong>
                  Invite someone to
                  Conexa
                </strong>

                <span>
                  Share your registration
                  link.
                </span>
              </div>

              <button
                type="button"
                onClick={
                  copyInvite
                }
              >
                {copied
                  ? "Copied ✓"
                  : "Copy link"}
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="modal-error">
            {error}
          </div>
        )}

        <div className="modal-list">
          {tab === "friends" && (
            <>
              {filteredFriends.length ===
                0 && (
                <div className="modal-empty">
                  <div className="modal-empty-icon">
                    👥
                  </div>

                  <strong>
                    No friends found
                  </strong>

                  <span>
                    Add people from
                    “Find People” first.
                  </span>

                  <button
                    type="button"
                    className="modal-empty-action"
                    onClick={() => {
                      setTab(
                        "search"
                      );
                      setQuery("");
                    }}
                  >
                    Find People
                  </button>
                </div>
              )}

              {filteredFriends.map(
                (friend) => {
                  const id =
                    getUserId(
                      friend
                    );

                  const name =
                    getName(
                      friend
                    );

                  return (
                    <button
                      type="button"
                      key={id}
                      className="modal-list-item"
                      onClick={() =>
                        onSelect(
                          friend
                        )
                      }
                    >
                      <div className="modal-avatar">
                        {friend?.avatar ? (
                          <img
                            src={
                              friend.avatar
                            }
                            alt=""
                          />
                        ) : (
                          initials(
                            name
                          )
                        )}
                      </div>

                      <div className="modal-user-info">
                        <strong>
                          {name}
                        </strong>

                        {friend?.username && (
                          <small>
                            @
                            {
                              friend.username
                            }
                          </small>
                        )}
                      </div>

                      <span className="modal-open-icon">
                        →
                      </span>
                    </button>
                  );
                }
              )}
            </>
          )}

          {tab === "search" && (
            <>
              {searching && (
                <div className="modal-empty">
                  <div className="modal-loading">
                    <span />
                    <span />
                    <span />
                  </div>

                  <strong>
                    Searching...
                  </strong>
                </div>
              )}

              {!searching &&
                query.trim()
                  .length === 0 && (
                  <div className="modal-empty">
                    <div className="modal-empty-icon">
                      🔎
                    </div>

                    <strong>
                      Find people
                    </strong>

                    <span>
                      Search by name or
                      username.
                    </span>
                  </div>
                )}

              {!searching &&
                query.trim()
                  .length === 1 && (
                  <div className="modal-empty">
                    Type at least 2
                    characters.
                  </div>
                )}

              {!searching &&
                query.trim()
                  .length >= 2 &&
                results.length ===
                  0 && (
                  <div className="modal-empty">
                    <div className="modal-empty-icon">
                      😕
                    </div>

                    <strong>
                      No users found
                    </strong>

                    <span>
                      Try another name
                      or username.
                    </span>
                  </div>
                )}

              {!searching &&
                results.map(
                  (user) => {
                    const id =
                      getUserId(
                        user
                      );

                    const name =
                      getName(
                        user
                      );

                    const sent =
                      Boolean(
                        sentTo[id]
                      );

                    return (
                      <div
                        key={id}
                        className="modal-list-item search-result"
                      >
                        <div className="modal-avatar">
                          {user?.avatar ? (
                            <img
                              src={
                                user.avatar
                              }
                              alt=""
                            />
                          ) : (
                            initials(
                              name
                            )
                          )}
                        </div>

                        <div className="search-result-info">
                          <strong>
                            {name}
                          </strong>

                          {user?.username && (
                            <small>
                              @
                              {
                                user.username
                              }
                            </small>
                          )}

                          {user?.email && (
                            <small>
                              {
                                user.email
                              }
                            </small>
                          )}
                        </div>

                        {sent ? (
                          <span className="request-sent">
                            <Check
                              size={15}
                            />
                            Sent
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="add-btn"
                            onClick={() =>
                              sendRequest(
                                id
                              )
                            }
                            title="Send friend request"
                          >
                            <UserPlus
                              size={16}
                            />
                          </button>
                        )}
                      </div>
                    );
                  }
                )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}