import React, { useState } from "react";

export default function TeamPanel({ request, teams, space, folder, onSpace, onFolder, onChanged }) {
  const [error, setError] = useState("");
  const [invite, setInvite] = useState({ username: "", role: "editor" });
  const team = teams.find((t) => t.id === space);
  const invites = teams.filter((t) => t.status === "invited");
  const manage = team && ["owner", "admin"].includes(team.role);
  const me = team?.role;

  const run = async (path, method, body) => {
    setError("");
    try {
      const data = await request(`/teams${path}`, method, body);
      await onChanged();
      return data;
    } catch (err) { setError(err.message); }
  };

  const newTeam = async () => {
    const name = window.prompt("Team name");
    if (!name?.trim()) return;
    const data = await run("", "POST", { name });
    if (data) onSpace(data.team.id);
  };

  const newFolder = () => {
    const name = window.prompt("Folder name");
    if (name?.trim()) run(`/${team.id}/folders`, "POST", { name });
  };

  const removeFolder = async () => {
    if (!window.confirm("Remove this folder? Its documents stay in the team.")) return;
    if (await run(`/${team.id}/folders/${folder}`, "DELETE")) onFolder("");
  };

  const sendInvite = async (e) => {
    e.preventDefault();
    if (await run(`/${team.id}/invite`, "POST", invite)) setInvite({ ...invite, username: "" });
  };

  return (
    <div className="wsp-teams">
      {invites.map((t) => (
        <div className="wsp-invite" key={t.id}>
          <span>Invitation to <b>{t.name}</b> as {t.role}</span>
          <button type="button" className="wsp-btn wsp-primary" onClick={() => run(`/${t.id}/respond`, "POST", { accept: true })}>Accept</button>
          <button type="button" className="wsp-btn" onClick={() => run(`/${t.id}/respond`, "POST", { accept: false })}>Decline</button>
        </div>
      ))}

      <div className="wsp-bar">
        <select className="wsp-grow" aria-label="Space" value={space} onChange={(e) => onSpace(e.target.value)}>
          <option value="">My documents</option>
          {teams.filter((t) => t.status === "active").map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <button type="button" className="wsp-btn" onClick={newTeam}>+ Team</button>
      </div>

      {team && <>
        <div className="wsp-bar">
          <select className="wsp-grow" aria-label="Folder filter" value={folder} onChange={(e) => onFolder(e.target.value)}>
            <option value="">All folders</option>
            {team.folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
          {me !== "viewer" && <button type="button" className="wsp-btn" onClick={newFolder}>+ Folder</button>}
          {manage && folder && <button type="button" className="wsp-btn" aria-label="Remove folder" onClick={removeFolder}>✕</button>}
        </div>

        <details>
          <summary>Members ({team.members.length})</summary>
          {team.members.map((m) => (
            <div className="wsp-bar wsp-member" key={m.user}>
              <span className="wsp-grow">@{m.username}{m.status === "invited" && " (invited)"}</span>
              {me === "owner" && m.role !== "owner"
                ? <select aria-label={`Role of ${m.username}`} value={m.role}
                    onChange={(e) => run(`/${team.id}/members/${m.user}`, "PATCH", { role: e.target.value })}>
                    <option>admin</option><option>editor</option><option>viewer</option>
                  </select>
                : <small>{m.role}</small>}
              {m.role !== "owner" && (me === "owner" || (me === "admin" && m.role !== "admin")) &&
                <button type="button" className="wsp-btn" aria-label={`Remove ${m.username}`}
                  onClick={() => window.confirm(`Remove @${m.username}?`) && run(`/${team.id}/members/${m.user}`, "DELETE")}>✕</button>}
            </div>
          ))}
          {manage &&
            <form className="wsp-bar" onSubmit={sendInvite}>
              <input required placeholder="Username" value={invite.username} onChange={(e) => setInvite({ ...invite, username: e.target.value })} />
              <select aria-label="Role" value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value })}>
                {me === "owner" && <option>admin</option>}
                <option>editor</option><option>viewer</option>
              </select>
              <button className="wsp-btn wsp-primary">Invite</button>
            </form>}
        </details>
      </>}
      {error && <p className="wsp-error" role="alert">{error}</p>}
    </div>
  );
}