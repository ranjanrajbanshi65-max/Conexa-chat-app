
import React, { useRef, useState } from "react";

const AttachmentMenu = ({ onFilesSelected }) => {
  const fileInputRef = useRef(null);
  const [open, setOpen] = useState(false);

  const openFilePicker = () => {
    fileInputRef.current?.click();
    setOpen(false);
  };

  const handleFilesChange = (event) => {
    const files = Array.from(event.target.files || []);

    if (files.length > 0) {
      onFilesSelected?.(files);
    }

    event.target.value = "";
  };

  const handleCamera = () => {
    fileInputRef.current?.click();
    setOpen(false);
  };

  return (
    <div className="attachment-menu">
      <button
        type="button"
        className="attachment-menu-trigger"
        onClick={() => setOpen((previous) => !previous)}
        title="Attach files"
        aria-label="Attach files"
        aria-expanded={open}
      >
        ＋
      </button>

      {open && (
        <div className="attachment-menu-dropdown">
          <button
            type="button"
            className="attachment-menu-item"
            onClick={openFilePicker}
          >
            <span>📎</span>
            <span>Files</span>
          </button>

          <button
            type="button"
            className="attachment-menu-item"
            onClick={openFilePicker}
          >
            <span>🖼️</span>
            <span>Photos & Videos</span>
          </button>

          <button
            type="button"
            className="attachment-menu-item"
            onClick={handleCamera}
          >
            <span>📷</span>
            <span>Camera</span>
          </button>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        hidden
        multiple
        accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip"
        onChange={handleFilesChange}
      />
    </div>
  );
};

export default AttachmentMenu;

