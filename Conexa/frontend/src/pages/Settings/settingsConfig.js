// All settings from your feature list.
// t = toggle, s = dropdown, x = text/time/color input, a = action (needs its own backend work)
const t = (label, def = false) => ({ label, type: "toggle", def });
const s = (label, options) => ({ label, type: "select", options: options.split(","), def: options.split(",")[0] });
const x = (label, type, def = "") => ({ label, type, def });
const a = (label) => ({ label, type: "action" });
const who = "Everyone,Friends,Nobody";
const quality = "Auto,High,Low";

const sections = [
  ["appearance", "Appearance & Personalization", [
    s("Theme", "Dark,Light,Purple,Emerald,Midnight Blue, black, grey"), t("Instant theme switching", true),
    t("Save theme preference in database", true), t("Apply theme across the entire application", true),
    x("Custom accent color", "color", "#6366f1"), s("Font size selection", ",Small,Nedium,Large"),
    s("Compact and comfortable layout", "Comfortable,Compact"),
    x("Customize chat background", "color", "#0f172a"), x("Customize message bubble colors", "color", "#6366f1"), x("Customize massage bubble color", "color", "#0977"), x("Customize massage bubble color", "color", "#8665"), x("Customize massage bubble color","color", "#0b0f19"), x("Customize massage bubble color", "color", "#7415")]],
  ["privacy", "Privacy & Active Status", [
    t("Show online status", true), s("Last Seen visibility", who), t("Busy status"), t("Invisible mode"),
    t("Typing indicator", true), t("Read receipts", true), s("Profile visibility", who),
    s("Who can send messages", who), s("Who can send friend requests", "Everyone,Friends of friends,Nobody"),
    a("Blocked users management"), a("Unblock users"), t("Private conversation protection", true),
    t("Hide private conversation participants"), a("Privacy settings for groups"), a("Privacy settings for profile information")]],
  ["invisible", "Scheduled Invisible Mode", [
    t("Enable Invisible Mode schedule"), s("Duration", "15 minutes,30 minutes,1 hour,4 hours,Until manually disabled,Custom"),
    x("Custom start time", "time", "22:00"), x("Custom end time", "time", "07:00"), t("Repeat every day"),
    x("Select specific weekdays", "days"), t("Automatically return to previous status", true),
    a("Backend-controlled scheduling"), t("Stay connected and receive messages while invisible", true)]],
  ["discover", "Random Chat & Discover", [
    a("Discover random Conexa users"), a("Find available users"), a("Send chat requests"), a("Accept chat requests"),
    a("Reject chat requests"), a("Cancel pending requests"), t("Chat with multiple people simultaneously"),
    t("Separate persistent conversations", true), a("Discover user profiles"), a("Search and filter users"),
    a("Block users"), a("Report users"), a("End random conversations"), t("Prevent duplicate active matches", true)]],
  ["security", "Security & App Lock", [
    t("Enable App Lock"), a("Set PIN"), a("Change PIN"), t("Password-based lock option"),
    t("Biometric authentication where supported"), t("Automatic app locking"), a("Lock immediately"),
    s("Lock after", "1 minute,5 minutes,15 minutes,30 minutes"), a("Forgot PIN recovery"), a("Manage trusted devices"),
    a("View active sessions"), a("Log out individual devices"), a("Log out all other devices"),
    t("Login notifications", true), t("Suspicious login alerts", true), a("Account security overview")]],
  
  ["accessibility", "Accessibility", [
    t("Larger text"),
    s("Adjustable font size", "10%,20%,50%,80%,100%,110%,125%,150%"),
    t("High contrast mode"),
    t("Reduced motion"),
    t("Keyboard navigation", true),
    t("Screen-reader labels", true),
    t("Clear focus indicators"),
    t("Better color visibility"),
    t("Accessible buttons and controls")
  ]],

    ["chat", "Chat Preferences", [
    a("Create chat folders"), a("Rename folders"), a("Move chats between folders"), a("Favorite conversations"),
    a("Archive conversations"), a("Restore archived chats"), t("Temporary messages"),
    s("Auto-delete messages", "Off,24 hours,7 days,30 days"), s("Chat notification sound", "Default,Chime,Pop"),
    a("Mute individual conversations"), t("Notification preview", true), t("Focus mode"), t("Automatic replies"),
    a("Custom chat wallpaper"), s("Message display preferences", "Bubbles,Plain")]],

  ["notifications", "Notifications & Sounds", [
    t("Enable notifications", true),
    t("Message notifications", true),
    t("Play sound for new messages", true),

    s(
      "Message notification sound",
      "Aurora,Orbit,Prism,Dewdrop,Stardust,Velvet,Ember,Comet,Bloom,EchoGlass,Moonbeam,PixelBird,Solstice,Ripple,Lullaby,Nova,Cinder,Tidal"
    ),

    t("Friend request notifications", true),
    t("Group notifications", true),
    t("Call notifications", true),

    s(
      "Mute notifications temporarily",
      "Off,15 minutes,1 hour,8 hours,Until I change it"
    ),

    t("Scheduled Do Not Disturb"),
    t("Desktop notification control"),
    t("Notification preview privacy")
  ]],

  ["account", "Account & Profile", [
    x("Edit profile name", "text"), x("Edit username", "text"), a("Change profile picture"), x("Edit bio", "text"),
    a("Account information"), a("Change password"), a("Change email"), a("Change phone number"),
    a("Account verification"), a("Download account data"), a("Deactivate account"), a("Delete account")]],
  ["groups", "Groups & Calls", [
    a("Group privacy controls"), s("Who can invite you", who), s("Who can add you to groups", who),
    s("Group notification preferences", "All,Mentions only,None"), a("Default microphone settings"),
    a("Default camera settings"), s("Incoming call permissions", who), a("Call privacy"),
    a("Camera and microphone permissions"), s("Call background preferences", "None,Blur"),
    s("Video quality preferences", quality)]],
  ["media", "Media & Storage", [
    s("Automatic media downloads", "Wi-Fi only,Always,Never"), s("Image quality selection", quality),
    s("Video quality selection", quality), t("Data saver mode"), a("Storage usage overview"), a("Clear cache"),
    a("Manage downloaded files"), t("Media auto-play", true), s("Upload quality preferences", quality)]],
  ["advanced", "Advanced & Support", [
    s("Language selection", "English,Nepali,Hindi,Urdu,Chinease,Tamil"), a("App version information"), t("Early access / Beta program"),
    a("Report a problem"), a("Help center"), a("Terms and conditions"), a("Privacy policy"), a("Send feedback"),
    a("Reset preferences"), a("Connected applications management")]],
];

const slug = (v) => v.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

export const SECTIONS = sections.map(([id, title, items]) => ({
  id, title, items: items.map((i) => ({ ...i, key: `${id}_${slug(i.label)}` })),
}));

export const DEFAULTS = Object.fromEntries(
  SECTIONS.flatMap((sec) => sec.items.filter((i) => i.type !== "action").map((i) => [i.key, i.def]))
);