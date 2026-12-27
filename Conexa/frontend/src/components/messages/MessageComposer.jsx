import React,{useEffect,useRef,useState} from "react";
import AttachmentMenu from "./AttachmentMenu";

export default function MessageComposer({conversation,replyingTo,editingMessage,sending,onSend,onEdit,onCancelReply,onCancelEdit,onTyping}){
 const [text,setText]=useState(editingMessage?.content||"");
 const [files,setFiles]=useState([]);
 const [recording,setRecording]=useState(false);
 const ref=useRef(null);
 useEffect(()=>{setText(editingMessage?.content||"");ref.current?.focus();},[editingMessage]);
 if(!conversation)return null;
 const submit=async()=>{const value=text.trim();if(!value&&!files.length)return;if(editingMessage){await onEdit?.(editingMessage.id||editingMessage._id,value);return;}const attachments=files.map(f=>({name:f.name,type:f.type,size:f.size}));await onSend?.({content:value,type:files.length?(files[0].type?.startsWith("image/")?"image":"file"):"text",attachments});setText("");setFiles([]);};
 const voice=()=>{setRecording(v=>!v);setTimeout(()=>setRecording(false),3000);};
 return <div className="composer-wrap">
   {replyingTo&&<div className="composer-context"><span>Replying to: {replyingTo.content||"message"}</span><button onClick={onCancelReply}>×</button></div>}
   {editingMessage&&<div className="composer-context"><span>Editing message</span><button onClick={onCancelEdit}>×</button></div>}
   {files.length>0&&<div className="file-preview">{files.map(f=><span key={`${f.name}-${f.size}`}>📎 {f.name}<button onClick={()=>setFiles(x=>x.filter(y=>y!==f))}>×</button></span>)}</div>}
   <div className="composer">
    <AttachmentMenu onFilesSelected={setFiles}/>
    <button type="button" onClick={()=>setText(t=>`${t} 😊`)} title="Emoji">☺</button>
    <button type="button" onClick={()=>document.querySelector(".composer-wrap input[type=file]")?.click()} title="Media">▧</button>
    <textarea ref={ref} value={text} disabled={!conversation||sending} onChange={e=>{setText(e.target.value);onTyping?.(e.target.value.length>0?[{name:"You"}]:[]);}} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();submit();}}} placeholder={editingMessage?"Edit message...":"Write a message..."}/>
    <button type="button" onClick={voice} className={recording?"recording":""} title={recording?"Recording":"Voice message"}>{recording?"■":"🎤"}</button>
    <button type="button" className="send-button" disabled={sending||(!text.trim()&&!files.length)} onClick={submit}>{sending?"…":"➤"}</button>
   </div>
 </div>;
}
