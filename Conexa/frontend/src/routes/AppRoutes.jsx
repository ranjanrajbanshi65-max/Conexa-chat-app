import React from "react";

import {
  Navigate,
  Outlet,
  Route,
  Routes,
} from "react-router-dom";

import { useAuth } from "../context/AuthContext";

import MainLayout from "../components/layout/MainLayout";

// ============================================================
// AUTH PAGES
// ============================================================

import Login from "../pages/Auth/Login";
import Register from "../pages/Auth/Register";

// ============================================================
// MAIN PAGES
// ============================================================

import Chat from "../pages/Chat/Chat";
import Messages from "../pages/messages/Messages";
import Dashboard from "../pages/Dashboard/Dashboard";

// ============================================================
// COMMUNICATION
// ============================================================

import Contacts from "../pages/Contacts/Contacts";
import Groups from "../pages/Groups/Groups";
import Calls from "../pages/Calls/Calls";

// ============================================================
// GROUP INVITE (public page)
// ============================================================

import Join from "../pages/Groups/Join.jsx";

// ============================================================
// AI
// ============================================================

import AIPage from "../pages/AI/AIPage";

// ============================================================
// ACTIVITY
// ============================================================

import Notifications from "../pages/Notifications/Notifications";
import Search from "../pages/Search/Search";

// ============================================================
// USER
// ============================================================

import Profile from "../pages/Profile/Profile";
import Settings from "../pages/Settings/Settings";

// ============================================================
// PRODUCTIVITY
// ============================================================

import Workspace from "../pages/Workspace/Workspace";
import Tasks from "../pages/Workspace/Tasks";

//==============================================================
//FRIEND SUGGETIONS
//==============================================================
import FriendSuggestions from "../pages/Friends/FriendSuggestions";

// ============================================================
// LOADING SCREEN
// ============================================================

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#080b12]">
      <div className="flex flex-col items-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-2xl font-black text-white shadow-xl shadow-indigo-500/20">
          C
        </div>

        <div className="mt-5 flex items-center gap-2">
          <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500" />

          <span
            className="h-2 w-2 animate-bounce rounded-full bg-violet-500"
            style={{
              animationDelay: "120ms",
            }}
          />

          <span
            className="h-2 w-2 animate-bounce rounded-full bg-fuchsia-500"
            style={{
              animationDelay: "240ms",
            }}
          />
        </div>

        <p className="mt-4 text-sm font-semibold text-slate-600 dark:text-slate-300">
          Loading Conexa...
        </p>
      </div>
    </div>
  );
}

// ============================================================
// PROTECTED ROUTE
// ============================================================

function ProtectedRoute() {
  const {
    user,
    loading,
    isAuthenticated,
  } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  if (!isAuthenticated && !user) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  return <Outlet />;
}

// ============================================================
// PUBLIC ROUTE
// ============================================================

function PublicRoute({ children }) {
  const {
    user,
    loading,
    isAuthenticated,
  } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  if (isAuthenticated || user) {
    return (
      <Navigate
        to="/chat"
        replace
      />
    );
  }

  return children;
}

// ============================================================
// APP ROUTES
// ============================================================

function AppRoutes() {
  return (
    <Routes>
      {/* ======================================================
          PUBLIC ROUTES
      ====================================================== */}

      <Route
        path="/login"
        element={
          <PublicRoute>
            <Login />
          </PublicRoute>
        }
      />

      <Route
        path="/register"
        element={
          <PublicRoute>
            <Register />
          </PublicRoute>
        }
      />

      {/* Invite link: open to everyone (NOT inside ProtectedRoute or PublicRoute) */}
      <Route
        path="/join/:token"
        element={<Join />}
      />

      {/* ======================================================
          PROTECTED APPLICATION
      ====================================================== */}

      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          {/* ==================================================
              MAIN
          ================================================== */}

          <Route
            path="/chat"
            element={<Chat />}
          />

          <Route
            path="/messages"
            element={<Messages />}
          />

          <Route
            path="/dashboard"
            element={<Dashboard />}
          />

          {/* ==================================================
              COMMUNICATION
          ================================================== */}

          <Route
            path="/contacts"
            element={<Contacts />}
          />

          <Route
            path="/groups"
            element={<Groups />}
          />

          <Route
            path="/calls"
            element={<Calls />}
          />

          {/* ==================================================
              AI
          ================================================== */}

          <Route
            path="/ai"
            element={<AIPage />}
          />

          {/* ==================================================
              PRODUCTIVITY
          ================================================== */}

          <Route
            path="/workspace"
            element={<Workspace />}
          />

          <Route
            path="/tasks"
            element={<Tasks />}
          />
          {/*=================================================
          || FRIEND SUGGESTIONS
          ====================================================*/}

          <Route path="/friend-suggestions" element={<FriendSuggestions />} />

          {/* ==================================================
              ACTIVITY
          ================================================== */}

          <Route
            path="/notifications"
            element={<Notifications />}
          />

          <Route
            path="/search"
            element={<Search />}
          />

          {/* ==================================================
              USER
          ================================================== */}

          <Route
            path="/profile"
            element={<Profile />}
          />

          <Route
            path="/settings"
            element={<Settings />}
          />

          {/* ==================================================
              UNKNOWN PROTECTED ROUTE
          ================================================== */}

          <Route
            path="*"
            element={
              <Navigate
                to="/chat"
                replace
              />
            }
          />
        </Route>
      </Route>

      {/* ======================================================
          ROOT
      ====================================================== */}

      <Route
        path="/"
        element={
          <Navigate
            to="/chat"
            replace
          />
        }
      />

      {/* ======================================================
          GLOBAL FALLBACK
      ====================================================== */}

      <Route
        path="*"
        element={
          <Navigate
            to="/chat"
            replace
          />
        }
      />
    </Routes>
  );
}

export default AppRoutes;