import React from "react";

const sameDay=(a,b)=>new Date(a).toDateString()===new Date(b).toDateString();
const time=(v)=>{const d=new Date(v);return Number.isNaN(d.getTime())?"":d.toLocaleTimeString([], {hour:"numeric",minute:"2-digit"});};
const nameOf=(s)=>s?.name||s?.username||"User";

export default function MessageBubble({message,isOwn,onReply,onEdit,onDelete,onReaction}){
 const deleted=message.deletedForEveryone;
 return <article className={`message-row ${isOwn?"own":"other"}`}>
   <div className="message-bubble">
    {!isOwn&&<small className="sender-name">{nameOf(message.sender)}</small>}
    {message.replyTo&&<div className="reply-quote">Replying to a message</div>}
    <div className={deleted?"deleted-message":""}>{deleted?"This message was deleted.":message.content||"Attachment"}</div>
    {Array.isArray(message.reactions)&&message.reactions.length>0&&<div className="message-reactions">{message.reactions.map((r,i)=><span key={i}>{r.emoji||r}</span>)}</div>}
    <footer><time>{time(message.createdAt)}</time>{message.edited&&!deleted&&<em>edited</em>}</footer>
   </div>
   <div className="message-actions">
    <button onClick={()=>onReaction?.(message.id,"❤️")}>♥</button>
    <button onClick={()=>onReply?.(message)}>↩</button>
    {isOwn&&!deleted&&<><button onClick={()=>onEdit?.(message)}>✎</button><button onClick={()=>onDelete?.(message.id)}>⌫</button></>}
   </div>
 </article>;
}
