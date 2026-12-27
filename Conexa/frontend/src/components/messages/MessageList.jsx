import React, {useEffect, useRef} from "react";
import MessageBubble from "./MessageBubble";

export default function MessageList({messages=[],loading,currentUserId,typingUsers=[],onReply,onEdit,onDelete,onReaction,onMarkRead}){
 const ref=useRef(null);
 useEffect(()=>{ref.current?.scrollTo({top:ref.current.scrollHeight,behavior:"smooth"});},[messages,typingUsers]);
 if(loading)return <div className="message-list loading-messages"><div/><div/><div/></div>;
 return <div className="message-list" ref={ref} onMouseEnter={onMarkRead}>
   {!messages.length&&<div className="chat-empty-state"><span>💬</span><h3>No messages yet</h3><p>Send the first message.</p></div>}
   {messages.map(m=>{const senderId=m.sender?._id||m.sender?.id||m.sender?.userId||m.sender;return <MessageBubble key={m.id} message={m} isOwn={String(senderId)===String(currentUserId)} onReply={onReply} onEdit={onEdit} onDelete={onDelete} onReaction={onReaction}/>})}
   {typingUsers?.length>0&&<div className="typing-indicator"><span/><span/><span/>Someone is typing...</div>}
 </div>;
}