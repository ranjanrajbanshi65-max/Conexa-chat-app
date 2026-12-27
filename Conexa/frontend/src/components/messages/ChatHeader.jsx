import React from "react";
import { ChevronLeft, Phone, Video, Info } from "lucide-react";

const initials = (name = "U") =>
  name.split(/\s+/).map(x => x[0]).join("").slice(0, 2).toUpperCase();

export default function ChatHeader({
  conversation,
  onBack,
  onCall,
  onVideoCall,
  onDetails,
  detailsOpen,
}) {
  return (
    <header className="chat-header">
      <button className="mobile-back" onClick={onBack} aria-label="Back">
        <ChevronLeft size={20} />
      </button>

      <div className={`chat-avatar ${conversation?.online ? "online" : ""}`}>
        {conversation?.avatar
          ? <img src={conversation.avatar} alt="" />
          : initials(conversation?.name)}
      </div>

      <div className="chat-title">
        <strong>{conversation?.name || "Conversation"}</strong>
        <span>{conversation?.online ? "Online" : "Available"}</span>
      </div>

      <div className="chat-header-actions">
        <button onClick={onCall} aria-label="Voice call" title="Voice call">
          <Phone size={18} />
        </button>
        <button onClick={onVideoCall} aria-label="Video call" title="Video call">
          <Video size={18} />
        </button>
        <button
          className={detailsOpen ? "details-button active" : "details-button"}
          onClick={onDetails}
          aria-label="Conversation details"
          title="Conversation details"
        >
          <Info size={18} />
        </button>
      </div>
    </header>
  );
}