import React, { useEffect, useState } from "react";
import { Video, PhoneOff, Mic, MicOff, VideoOff } from "lucide-react";

const initials = (name = "U") =>
  name.split(/\s+/).map(x => x[0]).join("").slice(0, 2).toUpperCase();

export default function CallModal({ call, onEnd }) {
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!call) return;
    setSeconds(0);
    const t = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(t);
  }, [call]);

  if (!call) return null;

  const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");

  return (
    <div className="call-modal-overlay">
      <div className="call-modal">
        <div className="call-modal-avatar">
          {call.conversation?.avatar
            ? <img src={call.conversation.avatar} alt="" />
            : initials(call.conversation?.name)}
        </div>
        <h2>{call.conversation?.name || "Unknown"}</h2>
        <p>{call.mode === "video" ? "Video call" : "Voice call"} · {mins}:{secs}</p>

        <div className="call-modal-actions">
          <button
            className={muted ? "call-btn active" : "call-btn"}
            onClick={() => setMuted(m => !m)}
            aria-label={muted ? "Unmute" : "Mute"}
          >
            {muted ? <MicOff size={20} /> : <Mic size={20} />}
          </button>

          {call.mode === "video" && (
            <button
              className={camOff ? "call-btn active" : "call-btn"}
              onClick={() => setCamOff(c => !c)}
              aria-label={camOff ? "Turn camera on" : "Turn camera off"}
            >
              {camOff ? <VideoOff size={20} /> : <Video size={20} />}
            </button>
          )}

          <button className="call-btn end-call" onClick={onEnd} aria-label="End call">
            <PhoneOff size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}