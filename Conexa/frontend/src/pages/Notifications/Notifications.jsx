import React, { useState, useEffect } from "react";
import { MoreVertical, BellOff, Trash2, CheckCircle, Pin, Copy, Shield, Check } from "lucide-react";

export default function NotificationsComponent() {
  const [notifications, setNotifications] = useState(() => {
    try {
      const saved = localStorage.getItem("conexa_notifications");
      return saved ? JSON.parse(saved) : [
        { id: 1, title: "Alex Sharma sent you a message", type: "message", unread: true, pinned: false, source: "Alex Sharma" },
        { id: 2, title: "Missed voice call from Sarah Wilson", type: "call", unread: true, pinned: false, source: "Sarah Wilson" },
        { id: 3, title: "System update completed successfully", type: "system", unread: false, pinned: true, source: "System" },
      ];
    } catch {
      return [];
    }
  });

  const [blockedSources, setBlockedSources] = useState(() => {
    try {
      const saved = localStorage.getItem("conexa_blocked_notifications");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [activeMenu, setActiveMenu] = useState(null);
  const [showBlockedModal, setShowBlockedModal] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    localStorage.setItem("conexa_notifications", JSON.stringify(notifications));
  }, [notifications]);

  useEffect(() => {
    localStorage.setItem("conexa_blocked_notifications", JSON.stringify(blockedSources));
  }, [blockedSources]);

  const togglePin = (id) => {
    setNotifications(notifications.map(n => n.id === id ? { ...n, pinned: !n.pinned } : n));
    setActiveMenu(null);
  };

  const markAsReadUnread = (id) => {
    setNotifications(notifications.map(n => n.id === id ? { ...n, unread: !n.unread } : n));
    setActiveMenu(null);
  };

  const deleteNotification = (id) => {
    setNotifications(notifications.filter(n => n.id !== id));
    setActiveMenu(null);
  };

  const copyText = (n) => {
    navigator.clipboard.writeText(n.title);
    setCopiedId(n.id);
    setTimeout(() => setCopiedId(null), 2000);
    setActiveMenu(null);
  };

  const blockSource = (source) => {
    if (source && !blockedSources.includes(source)) {
      setBlockedSources([...blockedSources, source]);
    }
    setActiveMenu(null);
  };

  const unblockSource = (source) => {
    setBlockedSources(blockedSources.filter(s => s !== source));
  };

  const filteredNotifications = notifications
    .filter(n => !blockedSources.includes(n.source))
    .sort((a, b) => (b.pinned === true) - (a.pinned === true));

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Notifications</h1>
        <button
          onClick={() => setShowBlockedModal(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/10 dark:text-white text-xs font-semibold transition"
        >
          <Shield size={16} /> Blocked List ({blockedSources.length})
        </button>
      </div>

      <div className="bg-white dark:bg-[#10141d] rounded-2xl shadow-sm border dark:border-white/10 divide-y dark:divide-white/10">
        {filteredNotifications.length === 0 && (
          <p className="p-8 text-center text-sm text-gray-400">No notifications found.</p>
        )}
        {filteredNotifications.map((n) => (
          <div key={n.id} className="p-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-white/[0.03] transition relative">
            <div className="flex items-center space-x-3">
              <div className={`w-3 h-3 rounded-full ${n.unread ? 'bg-indigo-500' : 'bg-transparent'}`} />
              <div>
                <h3 className={`font-semibold text-gray-800 dark:text-white flex items-center gap-2 ${n.pinned ? 'text-indigo-600 dark:text-indigo-400' : ''}`}>
                  {n.pinned && <Pin size={14} className="rotate-45" />} {n.title}
                </h3>
                <p className="text-xs text-gray-400">From: {n.source} • {n.type}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {copiedId === n.id && (
                <span className="text-xs text-emerald-500 font-medium flex items-center gap-1">
                  <Check size={12} /> Copied
                </span>
              )}

              <div className="relative">
                <button 
                  onClick={() => setActiveMenu(activeMenu === n.id ? null : n.id)}
                  className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-white rounded-xl transition"
                >
                  <MoreVertical size={18} />
                </button>

                {activeMenu === n.id && (
                  <div className="absolute right-0 mt-2 w-52 bg-white dark:bg-[#181f2c] border dark:border-white/10 rounded-2xl shadow-xl z-20 py-1.5 text-sm">
                    <button 
                      onClick={() => markAsReadUnread(n.id)}
                      className="w-full text-left px-4 py-2.5 hover:bg-gray-100 dark:hover:bg-white/5 flex items-center gap-2.5 text-gray-700 dark:text-gray-200"
                    >
                      <CheckCircle size={15} /> Mark as {n.unread ? 'Read' : 'Unread'}
                    </button>
                    <button 
                      onClick={() => togglePin(n.id)}
                      className="w-full text-left px-4 py-2.5 hover:bg-gray-100 dark:hover:bg-white/5 flex items-center gap-2.5 text-gray-700 dark:text-gray-200"
                    >
                      <Pin size={15} /> {n.pinned ? 'Unpin' : 'Pin to Top'}
                    </button>
                    <button 
                      onClick={() => copyText(n)}
                      className="w-full text-left px-4 py-2.5 hover:bg-gray-100 dark:hover:bg-white/5 flex items-center gap-2.5 text-gray-700 dark:text-gray-200"
                    >
                      <Copy size={15} /> Copy Text
                    </button>
                    <button 
                      onClick={() => blockSource(n.source)}
                      className="w-full text-left px-4 py-2.5 hover:bg-gray-100 dark:hover:bg-white/5 flex items-center gap-2.5 text-amber-600 dark:text-amber-400"
                    >
                      <BellOff size={15} /> Block Notifications ({n.source})
                    </button>
                    <button 
                      onClick={() => deleteNotification(n.id)}
                      className="w-full text-left px-4 py-2.5 hover:bg-rose-50 dark:hover:bg-rose-500/10 flex items-center gap-2.5 text-rose-600"
                    >
                      <Trash2 size={15} /> Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Blocked Management Modal */}
      {showBlockedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#10141d] rounded-3xl p-6 shadow-2xl border dark:border-white/10">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Blocked Notification Sources</h2>
            {blockedSources.length === 0 ? (
              <p className="text-sm text-gray-400 py-6 text-center">No blocked contacts or sources.</p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto mb-6">
                {blockedSources.map((source) => (
                  <div key={source} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-white/5">
                    <span className="text-sm font-medium text-gray-800 dark:text-white">{source}</span>
                    <button
                      onClick={() => unblockSource(source)}
                      className="px-3 py-1 rounded-lg bg-indigo-500 text-white text-xs font-semibold hover:bg-indigo-600 transition"
                    >
                      Unblock
                    </button>
                  </div>
                ))}
              </div>
            )}
            <button
              onClick={() => setShowBlockedModal(false)}
              className="w-full py-3 rounded-2xl bg-slate-200 dark:bg-white/10 text-slate-800 dark:text-white font-semibold text-sm hover:bg-slate-300 transition"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}