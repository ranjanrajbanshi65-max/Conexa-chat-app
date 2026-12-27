import React from "react";
import {
  Bell,
  Menu,
  Search,
  Sparkles,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

function Header({ onMenuClick }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const pageTitles = {
    "/chat": "Messages",
    "/contacts": "Contacts",
    "/groups": "Groups",
    "/calls": "Calls",
    "/ai": "Conexa AI",
    "/workspace": "Workspace",
    "/tasks": "Tasks",
    "/notifications": "Notifications",
    "/search": "Search",
    "/profile": "Profile",
    "/settings": "Settings",
    "/dashboard": "Dashboard",
  };

  const title =
    pageTitles[location.pathname] || "Conexa";

  return (
    <header className="relative z-30 flex h-[72px] shrink-0 items-center justify-between border-b border-slate-200 bg-white/95 px-3 backdrop-blur-xl sm:px-5 lg:px-6 dark:border-slate-800 dark:bg-[#0d1118]/95">

      {/* =====================================================
          LEFT
      ===================================================== */}

      <div className="flex min-w-0 items-center gap-3">

        <button
          type="button"
          onClick={onMenuClick}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
        >
          <Menu size={21} />
        </button>

        <div className="min-w-0">
          <h1 className="truncate text-base font-black text-slate-900 sm:text-lg dark:text-white">
            {title}
          </h1>

          <p className="hidden text-xs text-slate-400 sm:block">
            Stay connected with your workspace.
          </p>
        </div>
      </div>

      {/* =====================================================
          RIGHT
      ===================================================== */}

      <div className="flex items-center gap-1 sm:gap-2">

        <button
          type="button"
          onClick={() => navigate("/search")}
          className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
        >
          <Search size={19} />
        </button>

        <button
          type="button"
          onClick={() => navigate("/ai")}
          className="hidden h-10 items-center gap-2 rounded-xl bg-indigo-50 px-3 text-xs font-bold text-indigo-600 sm:flex dark:bg-indigo-500/10 dark:text-indigo-400"
        >
          <Sparkles size={15} />
          Conexa AI
        </button>

        <button
          type="button"
          onClick={() => navigate("/notifications")}
          className="relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
        >
          <Bell size={19} />

          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-indigo-600" />
        </button>

        <button
          type="button"
          onClick={() => navigate("/profile")}
          className="ml-1 flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-xs font-black text-white"
          title={user?.name || "Profile"}
        >
          {(user?.name || "C").slice(0, 2).toUpperCase()}
        </button>

      </div>
    </header>
  );
}

export default Header;