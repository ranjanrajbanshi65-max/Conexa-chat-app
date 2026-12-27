import React, { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";

import Sidebar from "./Sidebar";
import Header from "./Header";
import MobileNav from "./MobileNav";

function MainLayout() {
  const [mobileSidebarOpen, setMobileSidebarOpen] =
    useState(false);

  useEffect(() => {
    const closeSidebar = () => {
      setMobileSidebarOpen(false);
    };

    window.addEventListener(
      "conexa:close-mobile-sidebar",
      closeSidebar
    );

    return () => {
      window.removeEventListener(
        "conexa:close-mobile-sidebar",
        closeSidebar
      );
    };
  }, []);

  useEffect(() => {
    if (!mobileSidebarOpen) {
      document.body.style.overflow = "";
      return;
    }

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileSidebarOpen]);

  return (
    <div className="h-screen w-full overflow-hidden bg-[#f5f7fb] text-slate-900 dark:bg-[#080b12] dark:text-white">

      {/* =====================================================
          DESKTOP SIDEBAR
      ===================================================== */}

      <Sidebar />

      {/* =====================================================
          MOBILE SIDEBAR DRAWER
      ===================================================== */}

      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-[100] lg:hidden">

          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileSidebarOpen(false)}
          />

          <div className="relative z-10 h-full w-[280px] shadow-2xl">
            <Sidebar mobile />
          </div>
        </div>
      )}

      {/* =====================================================
          MAIN APPLICATION
      ===================================================== */}

      <div className="flex h-full min-w-0 flex-col lg:pl-[76px]">

        <Header
          onMenuClick={() => setMobileSidebarOpen(true)}
        />

        <main className="min-h-0 flex-1 overflow-hidden pb-[68px] lg:pb-0">
          <Outlet />
        </main>

      </div>

      {/* =====================================================
          MOBILE BOTTOM NAV
      ===================================================== */}

      <MobileNav />

    </div>
  );
}

export default MainLayout;