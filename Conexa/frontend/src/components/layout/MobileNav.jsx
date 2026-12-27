import React from "react";
import {
  Bot,
  MessageCircle,
  MoreHorizontal,
  Phone,
  Users,
} from "lucide-react";
import { NavLink } from "react-router-dom";

const mobileNavigation = [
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
    label: "Calls",
    path: "/calls",
    icon: Phone,
  },
  {
    label: "AI",
    path: "/ai",
    icon: Bot,
  },
];

function MobileNav() {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl dark:border-slate-800 dark:bg-[#0d1118]/95 lg:hidden">
      <div className="mx-auto flex h-[68px] max-w-lg items-center justify-around">
        {mobileNavigation.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `
                flex min-w-[58px] flex-col items-center justify-center gap-1
                rounded-xl py-2 transition
                ${
                  isActive
                    ? "text-indigo-600 dark:text-indigo-400"
                    : "text-slate-400 dark:text-slate-500"
                }
              `}
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`
                      flex h-8 w-12 items-center justify-center rounded-xl
                      ${
                        isActive
                          ? "bg-indigo-50 dark:bg-indigo-500/10"
                          : ""
                      }
                    `}
                  >
                    <Icon
                      size={20}
                      strokeWidth={isActive ? 2.5 : 2}
                    />
                  </span>

                  <span className="text-[10px] font-bold">
                    {item.label}
                  </span>
                </>
              )}
            </NavLink>
          );
        })}

        <NavLink
          to="/notifications"
          className={({ isActive }) => `
            flex min-w-[58px] flex-col items-center justify-center gap-1
            rounded-xl py-2
            ${
              isActive
                ? "text-indigo-600 dark:text-indigo-400"
                : "text-slate-400 dark:text-slate-500"
            }
          `}
        >
          {({ isActive }) => (
            <>
              <span
                className={`
                  flex h-8 w-12 items-center justify-center rounded-xl
                  ${isActive ? "bg-indigo-50 dark:bg-indigo-500/10" : ""}
                `}
              >
                <MoreHorizontal size={21} />
              </span>

              <span className="text-[10px] font-bold">
                More
              </span>
            </>
          )}
        </NavLink>
      </div>
    </nav>
  );
}

export default MobileNav;