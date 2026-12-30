import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Facebook,
  Mail,
  MessageCircle,
  Music2,
  Search,
  Send,
  Smartphone,
  UserPlus,
  X,
} from "lucide-react";



import { api, getUser } from "../../lib/Api";

export default function AddFriendModal({
  open,
  onClose,
  onFriendAdded,
  userId,
}) {
  const [tab, setTab] = useState("invite");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sendingId, setSendingId] = useState("");
  const [sentIds, setSentIds] = useState([]);
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);

  const currentUser = getUser();
  const inviterId =
    userId || currentUser?._id || currentUser?.id || "";

  const inviteLink = `${window.location.origin}/register?ref=${encodeURIComponent(
    inviterId
  )}`;

  const inviteMessage = `Hi! Join me on Conexa so we can chat. ${inviteLink}`;
  const encodedMessage = encodeURIComponent(inviteMessage);

  useEffect(() => {
    if (!open) return;

    setError("");
    setNotice("");
  }, [open]);

  useEffect(() => {
    if (!open || tab !== "find" || !query.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        setError("");

        const data = await api(
          `/contacts/search?q=${encodeURIComponent(query.trim())}`
        );

        if (!cancelled) {
          const users =
            data?.users ||
            data?.contacts ||
            data?.results ||
            [];

          setResults(Array.isArray(users) ? users : []);
        }
      } catch (err) {
        if (!cancelled) {
          setResults([]);
          setError(
            err?.data?.message ||
              err?.message ||
              "Unable to search users."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, tab, query]);

  if (!open) return null;

  async function sendFriendRequest(user) {
    const id = user?._id || user?.id || user?.userId;

    if (!id) {
      setError("This user has no valid ID.");
      return;
    }

    try {
      setSendingId(String(id));
      setError("");
      setNotice("");

      const data = await api(`/contacts/request/${id}`, {
        method: "POST",
      });

      setSentIds((previous) => [...new Set([...previous, String(id)])]);

      setNotice(data?.message || "Friend request sent.");
      onFriendAdded?.(user);
    } catch (err) {
      setError(
        err?.data?.message ||
          err?.message ||
          "Unable to send friend request."
      );
    } finally {
      setSendingId("");
    }
  }

  async function copyText(value) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      setError("Unable to copy. Please copy the link manually.");
      return false;
    }
  }

  async function copyLink() {
    if (await copyText(inviteLink)) {
      setCopied(true);
      setNotice("Invite link copied.");
      setTimeout(() => setCopied(false), 1800);
    }
  }

  function openExternal(url) {
    window.open(url, "_blank", "noopener,noreferrer");
  }

  const digits = phone.replace(/[^\d]/g, "");

  const inviteOptions = [
    {
      id: "whatsapp",
      label: "WhatsApp",
      icon: <MessageCircle size={20} />,
      color: "bg-emerald-500",
      action: () =>
        openExternal(
          digits
            ? `https://wa.me/${digits}?text=${encodedMessage}`
            : `https://wa.me/?text=${encodedMessage}`
        ),
    },
    {
      id: "sms",
      label: "SMS",
      icon: <Smartphone size={20} />,
      color: "bg-sky-500",
      action: () => {
        window.location.href = `sms:${phone.trim()}?body=${encodedMessage}`;
      },
    },
    {
      id: "facebook",
      label: "Facebook",
      icon: <Facebook size={20} />,
      color: "bg-blue-600",
      action: () =>
        openExternal(
          `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
            inviteLink
          )}`
        ),
    },
    {
      id: "tiktok",
      label: "TikTok",
      icon: <Music2 size={20} />,
      color: "bg-slate-900",
      action: async () => {
        if (await copyText(inviteMessage)) {
          setNotice("Invite message copied. Paste it into TikTok.");
          openExternal("https://www.tiktok.com/messages");
        }
      },
    },
    {
      id: "email",
      label: "Email",
      icon: <Mail size={20} />,
      color: "bg-rose-500",
      action: () => {
        window.location.href = `mailto:?subject=${encodeURIComponent(
          "Join me on Conexa"
        )}&body=${encodedMessage}`;
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/[0.08] dark:bg-[#111722] sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
              <UserPlus size={20} />
            </div>

            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Add Friends
              </h2>
              <p className="text-xs text-slate-400">
                Find people or invite friends
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
          >
            <X size={19} />
          </button>
        </div>

        <div className="flex gap-2 border-b border-slate-200 px-5 py-3 dark:border-white/[0.06]">
          {[
            { id: "invite", label: "Invite friends" },
            { id: "find", label: "Find on Conexa" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setError("");
                setNotice("");
              }}
              className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                tab === item.id
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-white/[0.05] dark:text-slate-300"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {error && (
            <div className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600 dark:bg-red-500/10 dark:text-red-400">
              {error}
            </div>
          )}

          {notice && (
            <div className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
              {notice}
            </div>
          )}

          {tab === "invite" ? (
            <>
              <label className="mb-2 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Friend's phone number (optional)
              </label>

              <input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                inputMode="tel"
                placeholder="Country code, e.g. 9779812345678"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none focus:border-indigo-400 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-white"
              />

              <p className="mb-2 mt-5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                Share your invitation
              </p>

              <div className="grid grid-cols-5 gap-2">
                {inviteOptions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.action}
                    className="flex flex-col items-center gap-1.5 rounded-xl p-2 text-[11px] text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/[0.04]"
                  >
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-full text-white ${item.color}`}
                    >
                      {item.icon}
                    </span>
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50 p-4 dark:border-indigo-500/10 dark:bg-indigo-500/5">
                <p className="text-sm font-semibold text-slate-800 dark:text-white">
                  Invitation link
                </p>

                <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  Share this link so your friend can visit Conexa.
                </p>

                <div className="mt-3 flex gap-2">
                  <div className="min-w-0 flex-1 truncate rounded-lg border border-indigo-100 bg-white px-3 py-2 text-xs text-slate-500 dark:border-white/[0.06] dark:bg-[#0c1018] dark:text-slate-400">
                    {inviteLink}
                  </div>

                  <button
                    type="button"
                    onClick={copyLink}
                    className="flex shrink-0 items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-white/[0.08] dark:bg-white/[0.03]">
                <Search size={17} className="mr-2 shrink-0 text-slate-400" />

                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search name or username..."
                  className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none dark:text-white"
                />
              </div>

              <div className="mt-4">
                {loading ? (
                  <p className="py-10 text-center text-sm text-slate-400">
                    Searching...
                  </p>
                ) : !query.trim() ? (
                  <p className="py-8 text-center text-sm text-slate-500">
                    Search for people on Conexa.
                  </p>
                ) : results.length === 0 ? (
                  <div className="py-10 text-center">
                    <UserPlus
                      size={28}
                      className="mx-auto text-slate-300"
                    />
                    <p className="mt-2 text-sm text-slate-500">
                      No users found.
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab("invite")}
                      className="mt-2 text-xs font-semibold text-indigo-600 underline"
                    >
                      Invite them instead
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {results.map((user, index) => {
                      const id = String(
                        user?._id || user?.id || user?.userId || index
                      );

                      const name =
                        user?.name ||
                        user?.fullName ||
                        user?.username ||
                        "Conexa User";

                      const relation = user?.relation || "none";
                      const sent = sentIds.includes(id) || relation === "sent";
                      const isFriend = relation === "friend";
                      const received = relation === "received";
                      const sending = sendingId === id;

                      return (
                        <div
                          key={id}
                          className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-white/[0.06]"
                        >
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white">
                            {name.slice(0, 1).toUpperCase()}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-800 dark:text-white">
                              {name}
                            </p>

                            {user?.username && (
                              <p className="truncate text-xs text-slate-400">
                                @{user.username}
                              </p>
                            )}
                          </div>

                          {isFriend ? (
                            <span className="text-xs font-semibold text-emerald-600">
                              Friends
                            </span>
                          ) : received ? (
                            <span className="text-xs text-amber-600">
                              Request received
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={sent || sending}
                              onClick={() => sendFriendRequest(user)}
                              className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${
                                sent
                                  ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10"
                                  : "bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                              }`}
                            >
                              {sent ? (
                                <>
                                  <Check size={14} />
                                  Request Sent
                                </>
                              ) : sending ? (
                                "Sending..."
                              ) : (
                                <>
                                  <Send size={14} />
                                  Add
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex shrink-0 justify-end border-t border-slate-200 px-5 py-3 dark:border-white/[0.06]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-200"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}