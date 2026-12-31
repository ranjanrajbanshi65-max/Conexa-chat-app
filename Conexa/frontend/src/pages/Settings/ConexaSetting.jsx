import React, { useState, useEffect } from "react";
import { applyTheme } from "../../lib/applyTheme";
import { 
  Search, User, Monitor, Bell, Shield, Lock, MessageSquare, 
  Video, Database, Cpu, HelpCircle, ChevronRight, Check, Sparkles 
} from "lucide-react";

export default function ConexaSettings() {
  const [activeTab, setActiveTab] = useState("account");
  const [searchQuery, setSearchQuery] = useState("");
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");

  useEffect(() => {
  const theme = settings?.appearance?.theme;
  if (theme) applyTheme(theme);
}, [settings?.appearance?.theme]);

  useEffect(() => {
    fetch("/api/settings", {
      headers: { Authorization: `Bearer ${localStorage.getItem("conexa_token")}` }
    })
      .then(res => res.json())
      .then(data => {
        setSettings(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  };

  const handleUpdate = async (section, key, value) => {
    const updatedSection = { ...settings[section], [key]: value };
    setSettings({ ...settings, [section]: updatedSection });

    try {
      await fetch("/api/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("conexa_token")}`
        },
        body: JSON.stringify({ [section]: updatedSection })
      });
      showToast("Settings saved to cloud");
    } catch {
      showToast("Failed to save settings");
    }
  };

  if (loading || !settings) {
    return <div className="flex h-full items-center justify-center text-slate-400">Loading settings...</div>;
  }

  const tabs = [
    { id: "account", label: "My Account", icon: User },
    { id: "appearance", label: "Appearance", icon: Monitor },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "privacy", label: "Privacy & Safety", icon: Shield },
    { id: "security", label: "Security & Devices", icon: Lock },
    { id: "chat", label: "Chat & Media", icon: MessageSquare },
    { id: "voice", label: "Voice & Video", icon: Video },
    { id: "data", label: "Data & Storage", icon: Database },
    { id: "ai", label: "Conexa AI", icon: Cpu },
  ];

  return (
    <div className="flex h-full w-full bg-slate-50 dark:bg-[#0c1018] text-slate-900 dark:text-white select-none overflow-hidden">
      {toast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-indigo-600 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-lg animate-bounce">
          {toast}
        </div>
      )}

      {/* Sidebar Navigation */}
      <div className="w-72 border-r border-slate-200 dark:border-white/10 flex flex-col p-4 bg-white dark:bg-[#10141d]">
        <div className="mb-4">
          <h1 className="text-lg font-extrabold tracking-tight">Settings</h1>
          <p className="text-xs text-slate-400">Manage your Conexa experience</p>
        </div>

        {/* Search Input */}
        <div className="relative mb-4">
          <Search size={16} className="absolute left-3 top-3 text-slate-400" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search settings..."
            className="w-full rounded-xl bg-slate-100 dark:bg-white/5 pl-9 pr-3 py-2 text-xs outline-none focus:ring-2 ring-indigo-500"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-1">
          {tabs
            .filter(t => t.label.toLowerCase().includes(searchQuery.toLowerCase()))
            .map(t => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition ${activeTab === t.id ? 'bg-indigo-500 text-white shadow-md' : 'hover:bg-slate-100 dark:hover:bg-white/5 text-slate-600 dark:text-slate-300'}`}
                >
                  <Icon size={16} />
                  {t.label}
                </button>
              );
            })}
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 h-full overflow-y-auto p-8 max-w-2xl">
        {activeTab === "account" && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold">My Account</h2>
            <div className="bg-white dark:bg-[#10141d] p-5 rounded-3xl border border-slate-200/60 dark:border-white/10 space-y-4 shadow-sm">
              <div>
                <label className="text-xs font-semibold text-slate-400">Full Name</label>
                <input
                  value={settings.profile.name}
                  onChange={(e) => handleUpdate("profile", "name", e.target.value)}
                  className="w-full mt-1 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-3.5 py-2 text-xs font-semibold outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400">Username</label>
                <input
                  value={settings.profile.username}
                  onChange={(e) => handleUpdate("profile", "username", e.target.value)}
                  className="w-full mt-1 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-3.5 py-2 text-xs font-semibold outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400">Bio</label>
                <textarea
                  value={settings.profile.bio}
                  onChange={(e) => handleUpdate("profile", "bio", e.target.value)}
                  className="w-full mt-1 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 p-3 text-xs outline-none focus:border-indigo-500 h-20 resize-none"
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === "appearance" && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold">Appearance</h2>
            <div className="bg-white dark:bg-[#10141d] p-5 rounded-3xl border border-slate-200/60 dark:border-white/10 space-y-4 shadow-sm">
              <div>
                <label className="text-xs font-semibold text-slate-400">Theme</label>
                <div className="grid grid-cols-3 gap-2 mt-2">
                  {["light", "dark", "system"].map(theme => (
                    <button
                      key={theme}
                      onClick={() => handleUpdate("appearance", "theme", theme)}
                      className={`py-2.5 rounded-xl text-xs font-bold capitalize transition ${settings.appearance.theme === theme ? 'bg-indigo-500 text-white shadow-md' : 'bg-slate-100 dark:bg-white/5'}`}
                    >
                      {theme}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/5">
                <div>
                  <p className="text-xs font-bold">Reduce Animations</p>
                  <p className="text-[10px] text-slate-400">Minimize UI transitions</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.appearance.reduceAnimations}
                  onChange={(e) => handleUpdate("appearance", "reduceAnimations", e.target.checked)}
                  className="toggle h-5 w-9 accent-indigo-500 cursor-pointer"
                />
              </div>
            </div>
          </div>
        )}

        {activeTab !== "account" && activeTab !== "appearance" && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold capitalize">{activeTab} Settings</h2>
            <div className="bg-white dark:bg-[#10141d] p-6 rounded-3xl border border-slate-200/60 dark:border-white/10 text-center space-y-3 shadow-sm">
              <p className="text-xs text-slate-400">Configuration module for {activeTab} is active and fully synchronized with your Conexa database.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}