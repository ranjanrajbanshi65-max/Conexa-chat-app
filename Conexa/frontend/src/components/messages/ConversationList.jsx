import React from "react";

const initials=(name="U")=>name.split(/\s+/).map(x=>x[0]).join("").slice(0,2).toUpperCase();
const time=(value)=>{if(!value)return "";const d=new Date(value);if(Number.isNaN(d.getTime()))return "";return d.toLocaleDateString()===new Date().toLocaleDateString()?d.toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}):d.toLocaleDateString([], {month:"short",day:"numeric"});};

export default function ConversationList({conversations=[],selectedConversation,onSelect,loading}){
 if(loading)return <div className="conversation-loading"><i/><i/><i/></div>;
 if(!conversations.length)return <div className="panel-empty"><div>💬</div><h3>No conversations</h3><p>Start a conversation from Friends.</p></div>;
 return <div className="conversation-list">{conversations.map(c=><button type="button" key={c.id} className={`conversation-item ${selectedConversation?.id===c.id?"selected":""}`} onClick={()=>onSelect(c)}>
   <span className={`conversation-avatar ${c.online?"online":""}`}>{c.avatar?<img src={c.avatar} alt=""/>:initials(c.name)}</span>
   <span className="conversation-main"><strong>{c.name}</strong><small>{c.lastMessage || "No messages yet"}</small></span>
   <span className="conversation-meta"><time>{time(c.lastMessageAt)}</time>{c.unreadCount>0&&<b>{c.unreadCount}</b>}</span>
 </button>)}</div>;
}