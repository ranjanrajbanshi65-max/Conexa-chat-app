import React, {
  useEffect,
  useRef,
  useState,
} from "react";

const ContactMenu = ({
  onChat,
  onRemove,
  onBlock,
}) => {
  const [open, setOpen] =
    useState(false);

  const menuRef =
    useRef(null);

  useEffect(() => {
    const handleOutsideClick =
      (event) => {
        if (
          menuRef.current &&
          !menuRef.current.contains(
            event.target
          )
        ) {
          setOpen(false);
        }
      };

    document.addEventListener(
      "mousedown",
      handleOutsideClick
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleOutsideClick
      );
    };
  }, []);

  return (
    <div
      className="contact-menu"
      ref={menuRef}
    >
      <button
        type="button"
        className="contact-menu-trigger"
        onClick={() =>
          setOpen((current) => !current)
        }
        aria-label="Contact options"
      >
        ⋮
      </button>

      {open && (
        <div className="contact-menu-dropdown">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onChat?.();
            }}
          >
            💬 Start chat
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onRemove?.();
            }}
          >
            🗑️ Remove contact
          </button>

          <button
            type="button"
            className="danger"
            onClick={() => {
              setOpen(false);
              onBlock?.();
            }}
          >
            🚫 Block user
          </button>
        </div>
      )}
    </div>
  );
};

export default ContactMenu;