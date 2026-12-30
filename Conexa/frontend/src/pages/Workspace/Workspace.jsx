import React, { useCallback, useEffect, useRef, useState } from "react";
import TeamPanel from "./TeamPanel";
import RichText, { cleanHtml } from "./RichText";
import DocExtras from "./DocExtras";
import "./Workspace.css";

const API_ROOT = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "").replace(/\/api$/i, "");
const API = `${API_ROOT}/api`;

const TYPES = {
  doc: { icon: "📄", label: "Document", ext: "doc" },
  note: { icon: "📝", label: "Note", ext: "txt" },
  code: { icon: "💻", label: "Code", ext: "txt" },
  board: { icon: "📋", label: "Task board", ext: "json" },
};
const COLUMNS = [["todo", "To do"], ["doing", "In progress"], ["done", "Done"]];

async function request(path, method = "GET", body) {
  const token = localStorage.getItem("token") || localStorage.getItem("conexa_token");
  const res = await fetch(API + path, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || `Request failed: ${res.status}`), { status: res.status });
  return data;
}

const api = (path = "", method, body) => request(`/workspace${path}`, method, body);

function Board({ value, onChange, readOnly }) {
  const [text, setText] = useState("");
  let cards = [];
  try { cards = JSON.parse(value || "[]"); } catch {}
  const save = (next) => onChange(JSON.stringify(next));
  const move = (id, column) => save(cards.map((c) => (c.id === id ? { ...c, column } : c)));

  const add = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    save([...cards, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, text: text.trim(), column: "todo" }]);
    setText("");
  };

  return (
    <div className="wsp-board-wrap">
      {!readOnly &&
        <form className="wsp-bar" onSubmit={add}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="New task" maxLength={200} />
          <button className="wsp-btn wsp-primary">Add task</button>
        </form>}
      <div className="wsp-board">
        {COLUMNS.map(([key, label], i) => (
          <section key={key} className="wsp-column"
            onDragOver={(e) => !readOnly && e.preventDefault()}
            onDrop={(e) => !readOnly && move(e.dataTransfer.getData("text"), key)}>
            <h3>{label}</h3>
            {cards.filter((c) => c.column === key).map((c) => (
              <article key={c.id} className="wsp-task" draggable={!readOnly}
                onDragStart={(e) => e.dataTransfer.setData("text", c.id)}>
                <p>{c.text}</p>
                {!readOnly && <div>
                  {i > 0 && <button type="button" aria-label="Move left" onClick={() => move(c.id, COLUMNS[i - 1][0])}>←</button>}
                  {i < 2 && <button type="button" aria-label="Move right" onClick={() => move(c.id, COLUMNS[i + 1][0])}>→</button>}
                  <button type="button" aria-label="Delete task" onClick={() => save(cards.filter((x) => x.id !== c.id))}>✕</button>
                </div>}
              </article>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}

function Share({ doc, onShared }) {
  const [username, setUsername] = useState("");
  const [canEdit, setCanEdit] = useState(true);
  const [error, setError] = useState("");

  const run = async (request) => {
    setError("");
    try { onShared((await request()).doc); setUsername(""); }
    catch (err) { setError(err.message); }
  };

  return (
    <div className="wsp-share">
      <form className="wsp-bar" onSubmit={(e) => { e.preventDefault(); run(() => api(`/${doc.id}/share`, "POST", { username, canEdit })); }}>
        <input required value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" />
        <select aria-label="Permission" value={canEdit ? "edit" : "view"} onChange={(e) => setCanEdit(e.target.value === "edit")}>
          <option value="edit">Can edit</option>
          <option value="view">Can view</option>
        </select>
        <button className="wsp-btn wsp-primary">Share</button>
      </form>
      {error && <p className="wsp-error" role="alert">{error}</p>}
      {doc.shares.map((s) => (
        <div className="wsp-bar" key={s.user}>
          <span className="wsp-grow">@{s.username} ({s.canEdit ? "can edit" : "can view"})</span>
          <button type="button" className="wsp-btn" onClick={() => run(() => api(`/${doc.id}/share/${s.user}`, "DELETE"))}>Remove</button>
        </div>
      ))}
    </div>
  );
}

function Editor({ initial, folders, onChanged, onDeleted, onReload }) {
  const [doc, setDoc] = useState(initial);
  const [status, setStatus] = useState("Saved");
  const [sharing, setSharing] = useState(false);
  const [panel, setPanel] = useState(""); // "versions" or "comments"
  const [revision, setRevision] = useState(0);
  const forceSnapshot = useRef(false);
  const latest = useRef(initial);
  const dirty = useRef(false);
  const timer = useRef(null);
  const queue = useRef(Promise.resolve());

  // one save at a time, so an older save never overwrites a newer one
  const save = () => {
    clearTimeout(timer.current);
    queue.current = queue.current.then(async () => {
      if (!dirty.current) return;
      dirty.current = false;
      const { id, title, content, version } = latest.current;
      setStatus("Saving...");
      try {
        const snapshot = forceSnapshot.current;
        const data = await api(`/${id}`, "PATCH", { title, content, version, snapshot });
        forceSnapshot.current = false;
        latest.current = { ...latest.current, version: data.doc.version };
        setStatus(dirty.current ? "Unsaved changes" : "Saved");
        onChanged();
      } catch (err) {
        dirty.current = true;
        setStatus(err.status === 409 ? "conflict" : `Not saved: ${err.message}`);
      }
    });
  };

  const edit = (changes) => {
    latest.current = { ...latest.current, ...changes };
    setDoc(latest.current);
    dirty.current = true;
    setStatus("Unsaved changes");
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 800);
  };

  useEffect(() => {
    const warn = (e) => { if (dirty.current) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => { window.removeEventListener("beforeunload", warn); save(); };
  }, []);

  // restoring keeps the current text as a version first
  const restore = (old) => {
    if (!window.confirm("Replace the current content with this version?")) return;
    forceSnapshot.current = true;
    edit({ content: old.content });
    setRevision((n) => n + 1);
    setPanel("");
    save();
  };

  const asPage = () => {
    const title = doc.title.replace(/[&<>]/g, "");
    return `<!DOCTYPE html><meta charset="utf-8"><title>${title}</title><body style="font-family:sans-serif">${cleanHtml(doc.content)}</body>`;
  };

  // the browser's print window has "Save as PDF"
  const print = () => {
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;width:0;height:0;border:0";
    frame.onload = () => { frame.contentWindow.focus(); frame.contentWindow.print(); setTimeout(() => frame.remove(), 60000); };
    frame.srcdoc = asPage();
    document.body.appendChild(frame);
  };

  const download = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(doc.type === "doc"
      ? new Blob([asPage()], { type: "application/msword" })
      : new Blob([doc.content], { type: "text/plain" }));
    link.download = `${doc.title || "document"}.${TYPES[doc.type].ext}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  const remove = async () => {
    if (!window.confirm(`Delete "${doc.title}"? This cannot be undone.`)) return;
    try {
      clearTimeout(timer.current);
      dirty.current = false;
      await api(`/${doc.id}`, "DELETE");
      onDeleted();
    } catch (err) { setStatus(`Not deleted: ${err.message}`); }
  };

  const move = async (folder) => {
    try {
      await api(`/${doc.id}/folder`, "PUT", { folder });
      latest.current = { ...latest.current, folder: folder || null };
      setDoc(latest.current);
      onChanged();
    } catch (err) { setStatus(`Not moved: ${err.message}`); }
  };

  // Tab inserts spaces in the code editor
  const onKeyDown = (e) => {
    if (doc.type !== "code" || e.key !== "Tab" || e.shiftKey || !doc.canEdit) return;
    e.preventDefault();
    const { selectionStart: a, selectionEnd: b, value } = e.target;
    const el = e.target;
    edit({ content: value.slice(0, a) + "  " + value.slice(b) });
    requestAnimationFrame(() => el.setSelectionRange(a + 2, a + 2));
  };

  const words = doc.content.trim() ? doc.content.trim().split(/\s+/).length : 0;

  return (
    <div className="wsp-editor">
      <header className="wsp-bar">
        <input className="wsp-title wsp-grow" aria-label="Title" value={doc.title} maxLength={120}
          readOnly={!doc.canEdit} onChange={(e) => edit({ title: e.target.value })} />
        <small role="status">{!doc.canEdit ? "View only" : status === "conflict" ? "" : status}</small>
        <button type="button" className="wsp-btn" onClick={onReload} title="Load the latest version"
          disabled={status === "Saving..." || status === "Unsaved changes"}>⟳</button>
        <button type="button" className="wsp-btn" onClick={download}>{doc.type === "doc" ? "Word" : "Download"}</button>
        {doc.type === "doc" && <button type="button" className="wsp-btn" onClick={print}>PDF</button>}
        {["versions", "comments"].map((name) =>
          <button key={name} type="button" className="wsp-btn" aria-expanded={panel === name}
            onClick={() => setPanel(panel === name ? "" : name)}>{name === "versions" ? "History" : "Comments"}</button>)}
        {doc.owner && <button type="button" className="wsp-btn" aria-expanded={sharing} onClick={() => setSharing(!sharing)}>Share</button>}
        {doc.team && doc.canEdit &&
          <select aria-label="Move to folder" value={doc.folder || ""} onChange={(e) => move(e.target.value)}>
            <option value="">No folder</option>
            {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>}
        {doc.canDelete && <button type="button" className="wsp-btn" onClick={remove}>Delete</button>}
      </header>

      {status === "conflict" &&
        <p className="wsp-error" role="alert">
          Someone else saved this document, so your latest change is not saved.
          Copy or download your text, then press ⟳ to load their version.
        </p>}
      {sharing && <Share doc={doc} onShared={(d) => { latest.current = { ...latest.current, shares: d.shares }; setDoc(latest.current); }} />}

      {panel && <DocExtras mode={panel} doc={doc} api={api} onRestore={restore} />}

      {doc.type === "doc"
        ? <RichText key={revision} value={doc.content} readOnly={!doc.canEdit} onChange={(content) => edit({ content })} />
        : doc.type === "board"
        ? <Board value={doc.content} readOnly={!doc.canEdit} onChange={(content) => edit({ content })} />
        : <>
            <textarea className={`wsp-text${doc.type === "code" ? " wsp-code" : ""}`} aria-label="Content"
              value={doc.content} readOnly={!doc.canEdit} maxLength={60000} spellCheck={doc.type === "note"}
              wrap={doc.type === "code" ? "off" : "soft"} placeholder="Start typing..."
              onKeyDown={onKeyDown} onChange={(e) => edit({ content: e.target.value })} />
            <small className="wsp-count">{words} words, {doc.content.length} characters</small>
          </>}
    </div>
  );
}

export default function Workspace() {
  const [docs, setDocs] = useState([]);
  const [open, setOpen] = useState(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [round, setRound] = useState(0);
  const wanted = useRef(null);
  const [teams, setTeams] = useState([]);
  const [space, setSpace] = useState(""); // "" = my documents, otherwise a team id
  const [folder, setFolder] = useState("");

  const list = useCallback(async () => {
    try { setDocs((await api()).docs); setError(""); }
    catch (err) { setError(err.message); }
  }, []);

  const loadTeams = useCallback(async () => {
    try { setTeams((await request("/teams")).teams); }
    catch (err) { setError(err.message); }
  }, []);

  useEffect(() => { list(); loadTeams(); }, [list, loadTeams]);

  const team = teams.find((t) => t.id === space && t.status === "active");
  const canCreate = !space || (team && team.role !== "viewer");

  const switchSpace = (id) => { wanted.current = null; setSpace(id); setFolder(""); setOpen(null); };
  const teamsChanged = async () => { await loadTeams(); await list(); };

  const show = async (id) => {
    wanted.current = id;
    try {
      const { doc } = await api(`/${id}`);
      if (wanted.current !== id) return; // another document was clicked meanwhile
      setOpen(doc);
      setRound((n) => n + 1);
      setError("");
    } catch (err) { setError(err.message); }
  };

  const create = async (type) => {
    try {
      const { doc } = await api("", "POST", { type, team: space || null, folder: folder || null });
      await list();
      await show(doc.id);
    } catch (err) { setError(err.message); }
  };

  const shown = docs.filter((d) => (d.team || "") === space && (!folder || d.folder === folder) &&
    d.title.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="wsp">
      <aside className="wsp-side">
        <h1>Workspace</h1>
        <TeamPanel request={request} teams={teams} space={space} folder={folder}
          onSpace={switchSpace} onFolder={setFolder} onChanged={teamsChanged} />
        {canCreate && <div className="wsp-new">
          {Object.entries(TYPES).map(([type, t]) =>
            <button key={type} type="button" className="wsp-btn" onClick={() => create(type)}>{t.icon} New {t.label.toLowerCase()}</button>)}
        </div>}
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by title" aria-label="Search by title" />
        <nav>
          {shown.map((d) => (
            <button key={d.id} type="button" aria-current={open?.id === d.id ? "page" : undefined} onClick={() => open?.id !== d.id && show(d.id)}>
              <span>{TYPES[d.type].icon}</span>
              <span className="wsp-grow">{d.title || "Untitled"}{!d.team && !d.owner && <small>Shared with you</small>}</span>
            </button>
          ))}
          {!shown.length && <p className="wsp-empty">No documents</p>}
        </nav>
      </aside>
      <main className="wsp-main">
        {error && <p className="wsp-error" role="alert">{error}</p>}
        {open
          ? <Editor key={`${open.id}-${round}`} initial={open} folders={team?.folders || []} onChanged={list}
              onReload={() => show(open.id)} onDeleted={() => { setOpen(null); list(); }} />
          : <p className="wsp-empty">Create a document or choose one from the list.</p>}
      </main>
    </div>
  );
}