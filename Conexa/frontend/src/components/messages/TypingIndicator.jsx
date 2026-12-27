import React from "react";

export default function TypingIndicator({
  users = [],
}) {
  if (!users.length) {
    return null;
  }

  return (
    <div className="typing-indicator">
      <span />
      <span />
      <span />

      <label>
        {users.length === 1
          ? users[0]
          : `${users.length} people are typing...`}
      </label>
    </div>
  );
}