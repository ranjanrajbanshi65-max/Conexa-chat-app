import React from "react";
const initials=n=>(n||"U").split(/\s+/).map(x=>x[0]).join("").slice(0,2).toUpperCase();
export default function ChatDetails({conversation,messages=[],onClose,onCall,onVideoCall}){
 return <aside className="chat-details">
  <div className="details-header"><h2>Details</h2><button onClick={onClose}>×</button></div>
  <div className="details-profile"><div className="details-avatar">{conversation.avatar?<img src={conversation.avatar} alt=""/>:initials(conversation.name)}</div><h3>{conversation.name}</h3><p>{conversation.online?"Online":"Available"}</p></div>
  <div className="details-actions"><button onClick={onCall}>☎<span>Voice</span></button><button onClick={onVideoCall}>▣<span>Video</span></button></div>
  <div className="details-section"><span>Messages</span><strong>{messages.length}</strong></div>
  <div className="details-section"><span>Conversation ID</span><small>{conversation.id}</small></div>
 </aside>;
}