import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronRight,
  Clock3,
  FileText,
  Filter,
  FolderKanban,
  Group,
  MessageCircle,
  MoreHorizontal,
  Phone,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  UserPlus,
  Users,
  Video,
  X,
} from "lucide-react";

import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

/* =========================================================
   SHARED DATA
========================================================= */

const contactsData = [
  {
    id: 1,
    name: "Alex Morgan",
    username: "@alexmorgan",
    status: "online",
    avatar: "AM",
    lastMessage: "Are we meeting today?",
  },
  {
    id: 2,
    name: "Sarah Wilson",
    username: "@sarahw",
    status: "offline",
    avatar: "SW",
    lastMessage: "I sent the files.",
  },
  {
    id: 3,
    name: "Daniel Smith",
    username: "@daniel",
    status: "online",
    avatar: "DS",
    lastMessage: "Let's discuss this later.",
  },
  {
    id: 4,
    name: "Emma Johnson",
    username: "@emma",
    status: "away",
    avatar: "EJ",
    lastMessage: "Thanks!",
  },
];

const groupsData = [
  {
    id: 1,
    name: "Conexa Development",
    members: 12,
    description: "Development team",
    avatar: "CD",
  },
  {
    id: 2,
    name: "Marketing Team",
    members: 8,
    description: "Marketing and campaigns",
    avatar: "MT",
  },
  {
    id: 3,
    name: "Friends",
    members: 6,
    description: "Personal group",
    avatar: "FR",
  },
];

const callsData = [
  {
    id: 1,
    name: "Alex Morgan",
    type: "video",
    direction: "incoming",
    time: "Today, 10:20 AM",
    duration: "12 min",
  },
  {
    id: 2,
    name: "Sarah Wilson",
    type: "audio",
    direction: "outgoing",
    time: "Yesterday, 7:40 PM",
    duration: "8 min",
  },
  {
    id: 3,
    name: "Conexa Development",
    type: "video",
    direction: "incoming",
    time: "Yesterday, 3:10 PM",
    duration: "32 min",
  },
];

const initialNotifications = [
  {
    id: 1,
    title: "New message",
    description: "Alex Morgan sent you a message.",
    time: "2 minutes ago",
    unread: true,
    type: "message",
  },
  {
    id: 2,
    title: "Group invitation",
    description: "You were invited to Conexa Development.",
    time: "20 minutes ago",
    unread: true,
    type: "group",
  },
  {
    id: 3,
    title: "Task completed",
    description: "Sarah completed API integration.",
    time: "1 hour ago",
    unread: false,
    type: "task",
  },
  {
    id: 4,
    title: "New login",
    description: "Your account was accessed from Windows.",
    time: "Yesterday",
    unread: false,
    type: "security",
  },
];

const searchData = [
  {
    id: 1,
    type: "message",
    title: "Alex Morgan",
    description: "Are we meeting today?",
  },
  {
    id: 2,
    type: "person",
    title: "Sarah Wilson",
    description: "@sarahw",
  },
  {
    id: 3,
    type: "group",
    title: "Conexa Development",
    description: "12 members",
  },
  {
    id: 4,
    type: "file",
    title: "project-plan.pdf",
    description: "Shared in Conexa Development",
  },
];

const initialTasks = [
  {
    id: 1,
    title: "Finish authentication API",
    description: "Complete JWT authentication flow.",
    priority: "High",
    completed: false,
  },
  {
    id: 2,
    title: "Design mobile navigation",
    description: "Improve mobile communication UI.",
    priority: "Medium",
    completed: true,
  },
  {
    id: 3,
    title: "Connect Socket.IO",
    description: "Implement real-time messaging.",
    priority: "High",
    completed: false,
  },
  {
    id: 4,
    title: "Create workspace documentation",
    description: "Prepare documentation for the team.",
    priority: "Low",
    completed: false,
  },
];

/* =========================================================
   SHARED UI
========================================================= */

function PageShell({
  title,
  description,
  icon: Icon,
  children,
  action,
  onBack,
}) {
  return (
    <div className="h-full overflow-y-auto bg-[#f5f7fb] dark:bg-[#080b12]">
      <div className="mx-auto min-h-full w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            {onBack && (
              <button
                onClick={onBack}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-[#111620] dark:text-slate-300"
              >
                <ArrowLeft size={18} />
              </button>
            )}

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white shadow-lg shadow-indigo-500/20">
              <Icon size={21} />
            </div>

            <div className="min-w-0">
              <h1 className="truncate text-xl font-black text-slate-900 sm:text-2xl dark:text-white">
                {title}
              </h1>
              <p className="truncate text-sm text-slate-500 dark:text-slate-400">
                {description}
              </p>
            </div>
          </div>

          {action}
        </div>

        {children}
      </div>
    </div>
  );
}

function SearchBox({ value, onChange, placeholder = "Search..." }) {
  return (
    <div className="relative">
      <Search
        size={17}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
      />

      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-800 dark:bg-[#111620] dark:text-white"
      />
    </div>
  );
}

function Avatar({ children, large = false }) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 font-bold text-white ${
        large ? "h-16 w-16 text-lg" : "h-11 w-11 text-xs"
      }`}
    >
      {children}
    </div>
  );
}

function EmptyState({ icon: Icon, title, description }) {
  return (
    <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#111620]">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
        <Icon size={25} />
      </div>

      <h3 className="font-bold text-slate-900 dark:text-white">{title}</h3>

      <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
        {description}
      </p>
    </div>
  );
}

/* =========================================================
   CONTACTS
========================================================= */

export function ContactsPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("all");

  const filtered = useMemo(() => {
    return contactsData.filter((contact) => {
      const matchesSearch =
        contact.name.toLowerCase().includes(query.toLowerCase()) ||
        contact.username.toLowerCase().includes(query.toLowerCase());

      const matchesTab =
        tab === "all" ||
        (tab === "online" && contact.status === "online");

      return matchesSearch && matchesTab;
    });
  }, [query, tab]);

  return (
    <PageShell
      title="Contacts"
      description="People you communicate with on Conexa."
      icon={Users}
      action={
        <button className="flex h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700">
          <UserPlus size={17} />
          <span>Add Contact</span>
        </button>
      }
    >
      <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_auto]">
        <SearchBox
          value={query}
          onChange={setQuery}
          placeholder="Search contacts..."
        />

        <div className="flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#111620]">
          {["all", "online"].map((item) => (
            <button
              key={item}
              onClick={() => setTab(item)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold capitalize ${
                tab === item
                  ? "bg-indigo-600 text-white"
                  : "text-slate-500"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No contacts found"
          description="Try another search term."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((contact) => (
            <div
              key={contact.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-800 dark:bg-[#111620]"
            >
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Avatar>{contact.avatar}</Avatar>

                  <span
                    className={`absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-white dark:border-[#111620] ${
                      contact.status === "online"
                        ? "bg-emerald-500"
                        : contact.status === "away"
                          ? "bg-amber-500"
                          : "bg-slate-400"
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-bold text-slate-900 dark:text-white">
                    {contact.name}
                  </h3>

                  <p className="truncate text-xs text-slate-500">
                    {contact.username}
                  </p>
                </div>

                <button
                  onClick={() => navigate("/chat")}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400"
                >
                  <MessageCircle size={17} />
                </button>
              </div>

              <p className="mt-4 truncate text-sm text-slate-500 dark:text-slate-400">
                {contact.lastMessage}
              </p>
            </div>
          ))}
        </div>
      )}
    </PageShell>
  );
}

/* =========================================================
   GROUPS
========================================================= */

export function GroupsPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const filtered = groupsData.filter((group) =>
    group.name.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <PageShell
      title="Groups"
      description="Manage your team and community conversations."
      icon={Group}
      action={
        <button className="flex h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white">
          <Plus size={17} />
          Create Group
        </button>
      }
    >
      <div className="mb-5">
        <SearchBox
          value={query}
          onChange={setQuery}
          placeholder="Search groups..."
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((group) => (
          <div
            key={group.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111620]"
          >
            <div className="flex items-center gap-4">
              <Avatar large>{group.avatar}</Avatar>

              <div className="min-w-0 flex-1">
                <h3 className="truncate font-bold dark:text-white">
                  {group.name}
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  {group.members} members
                </p>
              </div>
            </div>

            <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
              {group.description}
            </p>

            <button
              onClick={() => navigate("/chat")}
              className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-slate-100 text-sm font-bold text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-200"
            >
              <MessageCircle size={16} />
              Open Conversation
            </button>
          </div>
        ))}
      </div>
    </PageShell>
  );
}

/* =========================================================
   CALLS
========================================================= */

export function CallsPage() {
  const [query, setQuery] = useState("");

  const filtered = callsData.filter((call) =>
    call.name.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <PageShell
      title="Calls"
      description="Your audio and video communication history."
      icon={Phone}
      action={
        <button className="flex h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white">
          <Phone size={17} />
          Start Call
        </button>
      }
    >
      <div className="mb-5">
        <SearchBox
          value={query}
          onChange={setQuery}
          placeholder="Search calls..."
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111620]">
        {filtered.map((call) => (
          <div
            key={call.id}
            className="flex flex-col gap-4 border-b border-slate-100 p-4 last:border-0 sm:flex-row sm:items-center dark:border-slate-800"
          >
            <Avatar>{call.name.slice(0, 2).toUpperCase()}</Avatar>

            <div className="min-w-0 flex-1">
              <h3 className="font-bold dark:text-white">{call.name}</h3>

              <p className="mt-1 text-xs text-slate-500">
                {call.direction} · {call.time} · {call.duration}
              </p>
            </div>

            <div className="flex gap-2">
              <button className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <Phone size={17} />
              </button>

              <button className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
                <Video size={17} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </PageShell>
  );
}

/* =========================================================
   NOTIFICATIONS
========================================================= */

export function NotificationsPage() {
  const [notifications, setNotifications] =
    useState(initialNotifications);

  const unread = notifications.filter((item) => item.unread).length;

  const markAllRead = () => {
    setNotifications((items) =>
      items.map((item) => ({ ...item, unread: false }))
    );
  };

  return (
    <PageShell
      title="Notifications"
      description={`${unread} unread notification${unread === 1 ? "" : "s"}.`}
      icon={Bell}
      action={
        <button
          onClick={markAllRead}
          className="flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 dark:border-slate-800 dark:bg-[#111620] dark:text-slate-200"
        >
          <Check size={17} />
          Mark all read
        </button>
      }
    >
      <div className="space-y-3">
        {notifications.map((notification) => (
          <div
            key={notification.id}
            onClick={() =>
              setNotifications((items) =>
                items.map((item) =>
                  item.id === notification.id
                    ? { ...item, unread: false }
                    : item
                )
              )
            }
            className={`cursor-pointer rounded-2xl border p-4 transition ${
              notification.unread
                ? "border-indigo-200 bg-indigo-50/60 dark:border-indigo-500/20 dark:bg-indigo-500/5"
                : "border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111620]"
            }`}
          >
            <div className="flex gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {notification.type === "message" && (
                  <MessageCircle size={19} />
                )}

                {notification.type === "group" && <Group size={19} />}

                {notification.type === "task" && (
                  <FolderKanban size={19} />
                )}

                {notification.type === "security" && (
                  <Shield size={19} />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-bold text-slate-900 dark:text-white">
                    {notification.title}
                  </h3>

                  {notification.unread && (
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-indigo-600" />
                  )}
                </div>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {notification.description}
                </p>

                <p className="mt-2 text-xs text-slate-400">
                  {notification.time}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </PageShell>
  );
}

/* =========================================================
   SEARCH
========================================================= */

export function SearchPage() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const results = useMemo(() => {
    if (!query.trim()) return [];

    return searchData.filter((item) => {
      const matchesQuery =
        item.title.toLowerCase().includes(query.toLowerCase()) ||
        item.description.toLowerCase().includes(query.toLowerCase());

      const matchesFilter =
        filter === "all" || item.type === filter;

      return matchesQuery && matchesFilter;
    });
  }, [query, filter]);

  return (
    <PageShell
      title="Search"
      description="Search across conversations, people, groups and files."
      icon={Search}
    >
      <div className="mx-auto max-w-4xl">
        <div className="mb-5">
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder="Search anything in Conexa..."
          />
        </div>

        <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
          {["all", "message", "person", "group", "file"].map((item) => (
            <button
              key={item}
              onClick={() => setFilter(item)}
              className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold capitalize ${
                filter === item
                  ? "bg-indigo-600 text-white"
                  : "bg-white text-slate-600 dark:bg-[#111620] dark:text-slate-300"
              }`}
            >
              {item === "all" ? "Everything" : `${item}s`}
            </button>
          ))}
        </div>

        {!query ? (
          <EmptyState
            icon={Search}
            title="Search Conexa"
            description="Start typing to find messages, people, groups and files."
          />
        ) : results.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No results"
            description="Nothing matched your search."
          />
        ) : (
          <div className="space-y-3">
            {results.map((result) => (
              <div
                key={result.id}
                className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111620]"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
                  {result.type === "message" && (
                    <MessageCircle size={18} />
                  )}

                  {result.type === "person" && <Users size={18} />}

                  {result.type === "group" && <Group size={18} />}

                  {result.type === "file" && <FileText size={18} />}
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="font-bold dark:text-white">
                    {result.title}
                  </h3>
                  <p className="truncate text-sm text-slate-500">
                    {result.description}
                  </p>
                </div>

                <ChevronRight size={18} className="text-slate-400" />
              </div>
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}

/* =========================================================
   PROFILE
========================================================= */

export function ProfilePage() {
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);

  const name = user?.name || "Conexa User";
  const email = user?.email || "user@conexa.local";
  const username = user?.username || "conexa_user";

  return (
    <PageShell
      title="Profile"
      description="Manage your personal Conexa identity."
      icon={Users}
      action={
        <button
          onClick={() => setEditing(!editing)}
          className="flex h-11 items-center justify-center rounded-xl bg-indigo-600 px-5 text-sm font-bold text-white"
        >
          {editing ? "Save Changes" : "Edit Profile"}
        </button>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-[#111620]">
          <Avatar large>
            {name.slice(0, 2).toUpperCase()}
          </Avatar>

          <h2 className="mt-4 text-xl font-black dark:text-white">
            {name}
          </h2>

          <p className="mt-1 text-sm text-slate-500">@{username}</p>

          <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Available
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111620]">
          <h3 className="font-bold dark:text-white">Personal Information</h3>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <ProfileField
              label="Full Name"
              value={name}
              editing={editing}
            />

            <ProfileField
              label="Username"
              value={`@${username}`}
              editing={editing}
            />

            <ProfileField
              label="Email"
              value={email}
              editing={editing}
            />

            <ProfileField
              label="Status"
              value="Available"
              editing={editing}
            />
          </div>

          <div className="mt-6">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Bio
            </label>

            <textarea
              disabled={!editing}
              defaultValue={
                user?.bio ||
                "Building the future with Conexa."
              }
              className="mt-2 min-h-28 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-indigo-400 disabled:cursor-default dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
        </div>
      </div>
    </PageShell>
  );
}

function ProfileField({ label, value, editing }) {
  return (
    <div>
      <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
        {label}
      </label>

      <input
        defaultValue={value}
        disabled={!editing}
        className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-400 disabled:cursor-default dark:border-slate-800 dark:bg-slate-900 dark:text-white"
      />
    </div>
  );
}

/* =========================================================
   SETTINGS
========================================================= */

export function SettingsPage() {
  const [section, setSection] = useState("general");

  const [settings, setSettings] = useState({
    notifications: true,
    sound: true,
    desktop: true,
    readReceipts: true,
    onlineStatus: true,
  });

  const toggle = (key) => {
    setSettings((current) => ({
      ...current,
      [key]: !current[key],
    }));
  };

  const sections = [
    { id: "general", label: "General", icon: Settings },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "privacy", label: "Privacy", icon: Shield },
  ];

  return (
    <PageShell
      title="Settings"
      description="Control your Conexa experience."
      icon={Settings}
    >
      <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
        <div className="flex gap-2 overflow-x-auto lg:block lg:space-y-2">
          {sections.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold lg:w-full ${
                  section === item.id
                    ? "bg-indigo-600 text-white"
                    : "bg-white text-slate-600 dark:bg-[#111620] dark:text-slate-300"
                }`}
              >
                <Icon size={17} />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#111620]">
          {section === "general" && (
            <>
              <SettingHeader
                title="General"
                description="Basic application preferences."
              />

              <div className="space-y-4">
                <SettingRow
                  title="Compact mode"
                  description="Use a denser interface."
                  value={false}
                  onChange={() => {}}
                />

                <SettingRow
                  title="Animations"
                  description="Enable interface animations."
                  value={true}
                  onChange={() => {}}
                />
              </div>
            </>
          )}

          {section === "notifications" && (
            <>
              <SettingHeader
                title="Notifications"
                description="Choose how Conexa alerts you."
              />

              <div className="space-y-4">
                <SettingRow
                  title="Push notifications"
                  description="Receive notifications for new activity."
                  value={settings.notifications}
                  onChange={() => toggle("notifications")}
                />

                <SettingRow
                  title="Message sounds"
                  description="Play a sound for new messages."
                  value={settings.sound}
                  onChange={() => toggle("sound")}
                />

                <SettingRow
                  title="Desktop notifications"
                  description="Show notifications on your desktop."
                  value={settings.desktop}
                  onChange={() => toggle("desktop")}
                />
              </div>
            </>
          )}

          {section === "privacy" && (
            <>
              <SettingHeader
                title="Privacy"
                description="Control your visibility and message privacy."
              />

              <div className="space-y-4">
                <SettingRow
                  title="Read receipts"
                  description="Allow people to see when messages are read."
                  value={settings.readReceipts}
                  onChange={() => toggle("readReceipts")}
                />

                <SettingRow
                  title="Online status"
                  description="Allow people to see when you're online."
                  value={settings.onlineStatus}
                  onChange={() => toggle("onlineStatus")}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </PageShell>
  );
}

function SettingHeader({ title, description }) {
  return (
    <div className="mb-6">
      <h2 className="text-lg font-black dark:text-white">{title}</h2>
      <p className="mt-1 text-sm text-slate-500">{description}</p>
    </div>
  );
}

function SettingRow({ title, description, value, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="min-w-0">
        <h3 className="font-bold dark:text-white">{title}</h3>
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      </div>

      <button
        onClick={onChange}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${
          value ? "bg-indigo-600" : "bg-slate-300 dark:bg-slate-700"
        }`}
      >
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
            value ? "left-6" : "left-1"
          }`}
        />
      </button>
    </div>
  );
}

/* =========================================================
   WORKSPACE
========================================================= */

export function WorkspacePage() {
  const navigate = useNavigate();

  const workspaces = [
    {
      name: "Conexa Development",
      description: "Product development workspace",
      members: 12,
      tasks: 18,
    },
    {
      name: "CodeWing Solution",
      description: "Client and project workspace",
      members: 8,
      tasks: 11,
    },
    {
      name: "Personal",
      description: "Personal projects and notes",
      members: 1,
      tasks: 5,
    },
  ];

  return (
    <PageShell
      title="Workspace"
      description="Organize teams, projects, files and tasks."
      icon={FolderKanban}
      action={
        <button className="flex h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white">
          <Plus size={17} />
          New Workspace
        </button>
      }
    >
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {workspaces.map((workspace) => (
          <div
            key={workspace.name}
            className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111620]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
                <FolderKanban size={21} />
              </div>

              <button className="text-slate-400">
                <MoreHorizontal size={19} />
              </button>
            </div>

            <h3 className="mt-5 font-black dark:text-white">
              {workspace.name}
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              {workspace.description}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <Stat label="Members" value={workspace.members} />
              <Stat label="Tasks" value={workspace.tasks} />
            </div>

            <button
              onClick={() => navigate("/tasks")}
              className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-slate-100 text-sm font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Open Workspace
              <ChevronRight size={16} />
            </button>
          </div>
        ))}
      </div>
    </PageShell>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-1 text-lg font-black dark:text-white">{value}</p>
    </div>
  );
}

/* =========================================================
   TASKS
========================================================= */

export function TasksPage() {
  const [tasks, setTasks] = useState(initialTasks);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const filtered = tasks.filter((task) => {
    const matchesSearch =
      task.title.toLowerCase().includes(query.toLowerCase()) ||
      task.description.toLowerCase().includes(query.toLowerCase());

    const matchesFilter =
      filter === "all" ||
      (filter === "open" && !task.completed) ||
      (filter === "done" && task.completed);

    return matchesSearch && matchesFilter;
  });

  const toggleTask = (id) => {
    setTasks((items) =>
      items.map((task) =>
        task.id === id
          ? { ...task, completed: !task.completed }
          : task
      )
    );
  };

  return (
    <PageShell
      title="Tasks"
      description="Plan, track and complete your work."
      icon={FolderKanban}
      action={
        <button
          onClick={() =>
            setTasks((items) => [
              ...items,
              {
                id: Date.now(),
                title: "New task",
                description: "Click to edit this task later.",
                priority: "Medium",
                completed: false,
              },
            ])
          }
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white"
        >
          <Plus size={17} />
          New Task
        </button>
      }
    >
      <div className="mb-5 grid gap-3 md:grid-cols-[1fr_auto]">
        <SearchBox
          value={query}
          onChange={setQuery}
          placeholder="Search tasks..."
        />

        <div className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#111620]">
          {["all", "open", "done"].map((item) => (
            <button
              key={item}
              onClick={() => setFilter(item)}
              className={`rounded-lg px-4 py-2 text-sm font-bold capitalize ${
                filter === item
                  ? "bg-indigo-600 text-white"
                  : "text-slate-500"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {filtered.map((task) => (
          <div
            key={task.id}
            className={`rounded-2xl border p-4 transition ${
              task.completed
                ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-500/20 dark:bg-emerald-500/5"
                : "border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111620]"
            }`}
          >
            <div className="flex gap-4">
              <button
                onClick={() => toggleTask(task.id)}
                className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                  task.completed
                    ? "border-emerald-500 bg-emerald-500 text-white"
                    : "border-slate-300 dark:border-slate-600"
                }`}
              >
                {task.completed && <Check size={14} />}
              </button>

              <div className="min-w-0 flex-1">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <h3
                    className={`font-bold ${
                      task.completed
                        ? "text-slate-400 line-through"
                        : "text-slate-900 dark:text-white"
                    }`}
                  >
                    {task.title}
                  </h3>

                  <span
                    className={`w-fit rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      task.priority === "High"
                        ? "bg-red-50 text-red-600"
                        : task.priority === "Medium"
                          ? "bg-amber-50 text-amber-600"
                          : "bg-emerald-50 text-emerald-600"
                    }`}
                  >
                    {task.priority}
                  </span>
                </div>

                <p className="mt-1 text-sm text-slate-500">
                  {task.description}
                </p>
              </div>

              <button className="self-start text-slate-400">
                <MoreHorizontal size={18} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </PageShell>
  );
}