const serializeGroup = require("./serializeGroup");

function displayName(user) {
  if (!user) return "User";

  for (const value of [user.name, user.fullName, user.username]) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  if (typeof user.email === "string" && user.email.trim()) {
    return user.email.split("@")[0];
  }

  return "User";
}

function initials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();

  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

module.exports = {
  displayName,
  initials,
  serializeGroup,
};
