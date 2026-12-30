import React, { useState } from "react";
import {
  Bell,
  Bot,
  ChevronDown,
  CircleUserRound,
  FolderKanban,
  Grid2X2,
  Group,
  MessageCircle,
  Phone,
  Search,
  Settings,
  Users,
  X,
  Plus,
} from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const mainNavigation = [
  {
    label: "Chat",
    path: "/chat",
    icon: MessageCircle,
  },
  {
    label: "Contacts",
    path: "/contacts",
    icon: Users,
  },
  {
    label: "Groups",
    path: "/groups",
    icon: Group,
  },
  {
    label: "Calls",
    path: "/calls",
    icon: Phone,
  },
  {
    label: "Settings",
    path: "/settings",
    icon: Settings,
  },
];

const workspaceNavigation = [
  {
    label: "Conexa AI",
    path: "/ai",
    icon: Bot,
  },
  {
    label: "Workspace",
    path: "/workspace",
    icon: FolderKanban,
  },
  {
    label: "Tasks",
    path: "/tasks",
    icon: Grid2X2,
  },
];

function Sidebar({ mobile = false }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [showAddModal, setShowAddModal] = useState(false);
  const [provider, setProvider] = useState("instagram");
  const [accountName, setAccountName] = useState("");
  const [accountUsername, setAccountUsername] = useState("");

  const displayName = user?.name || "Conexa User";
  const email = user?.email || "user@conexa.local";

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate("/login", { replace: true });
    }
  };

  const handleAddAccountSubmit = async (e) => {
    e.preventDefault();
    try {
          const res = await fetch(`${(import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "").replace(/\/api$/i, "")}/api/accounts/link`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          provider,
          providerAccountId: `${provider}_${Date.now()}`,
          name: accountName,
          username: accountUsername,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setShowAddModal(false);
        setAccountName("");
        setAccountUsername("");
        alert("Account linked successfully!");
      }
    } catch (err) {
      console.error("Failed to add account", err);
    }
  };

  return (
    <aside
      className={`
        flex h-full flex-col border-r border-slate-200
        bg-white dark:border-slate-800 dark:bg-[#0d1118]
        ${mobile ? "w-[280px]" : "fixed left-0 top-0 z-40 hidden w-[76px] lg:flex"}
      `}
    >
      <div
        className={`
          flex shrink-0 items-center
          ${mobile ? "justify-between px-5" : "justify-center"}
          h-[72px] border-b border-slate-100 dark:border-slate-800
        `}
      >
        <button
          type="button"
          onClick={() => navigate("/chat")}
          className="flex items-center gap-3"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-lg font-black text-white shadow-lg shadow-indigo-500/20">
            C
          </span>

          {mobile && (
            <span className="text-lg font-black tracking-tight text-slate-900 dark:text-white">
              Conexa
            </span>
          )}
        </button>

        {mobile && (
          <button
            type="button"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent("conexa:close-mobile-sidebar")
              );
            }}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={19} />
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
        <div className="space-y-1">
          {mainNavigation.map((item) => (
            <SidebarLink
              key={item.path}
              item={item}
              mobile={mobile}
            />
          ))}
        </div>

        <div className="my-4 border-t border-slate-100 dark:border-slate-800" />

        <div className="space-y-1">
          {workspaceNavigation.map((item) => (
            <SidebarLink
              key={item.path}
              item={item}
              mobile={mobile}
            />
          ))}
        </div>

        <div className="my-4 border-t border-slate-100 dark:border-slate-800" />

        <div className="space-y-1">
          <SidebarLink
            item={{
              label: "Notifications",
              path: "/notifications",
              icon: Bell,
            }}
            mobile={mobile}
          />

          <SidebarLink
            item={{
              label: "Search",
              path: "/search",
              icon: Search,
            }}
            mobile={mobile}
          />
        </div>
      </div>

      <div className="shrink-0 border-t border-slate-100 p-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => navigate("/profile")}
          className={`
            flex w-full items-center rounded-xl p-2
            transition hover:bg-slate-100 dark:hover:bg-slate-800
            ${mobile ? "gap-3" : "justify-center"}
          `}
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-xs font-black text-white">
            {displayName.slice(0, 2).toUpperCase()}
          </div>

          {mobile && (
            <div className="min-w-0 flex-1 text-left">
              <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                {displayName}
              </p>

              <p className="truncate text-xs text-slate-500">
                {email}
              </p>
            </div>
          )}
        </button>

        {mobile && (
          <div className="mt-2 space-y-2">
            <div className="flex items-center justify-between px-2 py-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Accounts</span>
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-50 dark:bg-indigo-500/10">
                  <Plus size={12} />
                </span>
                Add Account
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => navigate("/settings")}
                className="flex h-10 items-center justify-center gap-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                Settings
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="flex h-10 items-center justify-center gap-2 rounded-xl bg-red-50 text-xs font-bold text-red-600 dark:bg-red-500/10 dark:text-red-400"
              >
                Logout
              </button>
            </div>
          </div>
        )}
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#121820] rounded-2xl p-6 w-full max-w-md border border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Add New Account</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
            </div>
            <form onSubmit={handleAddAccountSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Platform</label>
                <select value={provider} onChange={(e) => setProvider(e.target.value)} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-2.5 text-sm text-slate-800 dark:text-white">
                  <option value="instagram">Instagram</option>
                  <option value="facebook">Facebook</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="meta">Meta Account Centre</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Account Display Name</label>
                <input type="text" required value={accountName} onChange={(e) => setAccountName(e.target.value)} placeholder="e.g. John Doe" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-2.5 text-sm text-slate-800 dark:text-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Username / Handle</label>
                <input type="text" value={accountUsername} onChange={(e) => setAccountUsername(e.target.value)} placeholder="e.g. @johndoe" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-2.5 text-sm text-slate-800 dark:text-white" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700">Save Account</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </aside>
  );
}

function SidebarLink({ item, mobile }) {
  const Icon = item.icon;

  return (
    <NavLink
      to={item.path}
      className={({ isActive }) => `
        group relative flex items-center rounded-xl
        transition-all duration-200
        ${
          mobile
            ? "h-12 gap-3 px-3"
            : "h-12 justify-center"
        }
        ${
          isActive
            ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400"
            : "text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
        }
      `}
    >
      {({ isActive }) => (
        <>
          {isActive && !mobile && (
            <span className="absolute left-0 h-7 w-1 rounded-r-full bg-indigo-600" />
          )}

          <Icon
            size={20}
            strokeWidth={isActive ? 2.4 : 2}
          />

          {mobile && (
            <span className="text-sm font-semibold">
              {item.label}
            </span>
          )}

          {!mobile && (
            <span className="pointer-events-none absolute left-[68px] z-50 hidden whitespace-nowrap rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white shadow-xl group-hover:block dark:bg-white dark:text-slate-900">
              {item.label}
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}

export default Sidebar;