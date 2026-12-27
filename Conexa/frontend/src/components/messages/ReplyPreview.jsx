import React from "react";

export default function ReplyPreview({
  message,
  onCancel,
}) {
  if (!message) return null;

  return (
    <div className="reply-preview">
      <div>
        <strong>
          Replying to{" "}
          {message.sender?.name ||
            "message"}
        </strong>

        <p>
          {message.content ||
            "Attachment"}
        </p>
      </div>

      <button
        type="button"
        onClick={onCancel}
        aria-label="Cancel reply"
      >
        ×
      </button>
    </div>
  );
}