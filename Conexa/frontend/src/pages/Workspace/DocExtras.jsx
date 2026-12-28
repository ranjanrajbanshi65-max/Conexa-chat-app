import React, { useEffect, useState } from "react";
import { cleanHtml } from "./RichText";

export default function DocExtras({ mode, doc, api, onRestore }) {
  const [items, setItems] = useState(null);
  const [preview, setPreview] = useState(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    try { setItems((await api(`/${doc.id}/${mode}`)).items); setError(""); }
    catch (err) { setError(err.message); setItems([]); }
  };
  useEffect(() => { setItems(null); setPreview(null); load(); }, [mode]);

  const send = async (request) => {
    try { await request(); setText(""); await load(); }
    catch (err) { setError(err.message); }
  };

  const view = async (id) => {
    try { setPreview((await api(`/${doc.id}/versions/${id}`)).item); }
    catch (err) { setError(err.message); }
  };

  return (
    <div className="wsp-share wsp-extras">
      {error && <p className="wsp-error" role="alert">{error}</p>}
      {!items && <p>Loading...</p>}
      {items && !items.length && <p>{mode === "comments" ? "No comments yet" : "No earlier versions yet"}</p>}

      {items?.map((item) => (
        <div className="wsp-bar" key={item.id}>
          <span className="wsp-grow">
            <small>@{item.username} · {new Date(item.at).toLocaleString()}</small>
            {mode === "comments" && <span className="wsp-comment">{item.text}</span>}
          </span>
          {mode === "versions"
            ? <button type="button" className="wsp-btn" onClick={() => view(item.id)}>View</button>
            : item.canDelete &&
              <button type="button" className="wsp-btn" onClick={() => send(() => api(`/${doc.id}/comments/${item.id}`, "DELETE"))}>Delete</button>}
        </div>
      ))}

      {mode === "comments" &&
        <form className="wsp-bar" onSubmit={(e) => { e.preventDefault(); send(() => api(`/${doc.id}/comments`, "POST", { text })); }}>
          <input required maxLength={1000} placeholder="Write a comment" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="wsp-btn wsp-primary">Post</button>
        </form>}

      {mode === "versions" && preview && <>
        {doc.type === "doc"
          ? <div className="wsp-page wsp-preview" dangerouslySetInnerHTML={{ __html: cleanHtml(preview.content) }} />
          : <pre className="wsp-preview">{preview.content}</pre>}
        {doc.canEdit &&
          <button type="button" className="wsp-btn wsp-primary" onClick={() => onRestore(preview)}>Restore this version</button>}
      </>}
    </div>
  );
}