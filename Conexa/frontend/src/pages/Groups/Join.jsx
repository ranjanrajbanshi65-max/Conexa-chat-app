import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ShieldCheck,
  Users,
  AlertCircle,
  LoaderCircle,
} from "lucide-react";
import { api } from "../../lib/groupApi";

export const PENDING_KEY = "conexa_pending_invite";

export default function Join() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [invite, setInvite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [invalidMsg, setInvalidMsg] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadInvitation() {
      setLoading(true);
      setInvite(null);
      setInvalidMsg("");
      setError("");
      setSuccess("");

      try {
        if (!token) {
          throw new Error("The invitation link is missing its token.");
        }

        const result = await api(
          `/invites/preview/${encodeURIComponent(token)}`,
          { auth: false }
        );

        if (!result?.invitation) {
          throw new Error("The invitation response was incomplete.");
        }

        if (!cancelled) {
          setInvite(result.invitation);
        }
      } catch (err) {
        if (!cancelled) {
          setInvalidMsg(
            err.message || "This invitation is unavailable."
          );
          localStorage.removeItem(PENDING_KEY);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadInvitation();

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function acceptInvite() {
    if (!token || joining) return;

    setJoining(true);
    setError("");
    setSuccess("");

    try {
      // Local guest mode: the backend identifies this browser through
      // the persistent x-guest-id header.
      await api(
        `/invites/accept/${encodeURIComponent(token)}`,
        {
          method: "POST",
          auth: false,
        }
      );

      localStorage.removeItem(PENDING_KEY);
      setSuccess("You joined the group successfully.");

      navigate("/groups", { replace: true });
    } catch (err) {
      setError(err.message || "Could not join the group.");
    } finally {
      setJoining(false);
    }
  }

  function openAuth(path) {
    if (token) {
      localStorage.setItem(PENDING_KEY, token);
    }

    navigate(path);
  }

  const group = invite?.group;
  const inviter = invite?.inviter;

  const groupName = group?.name || "Conexa group";
  const inviterName =
    inviter?.name || inviter?.username || "A Conexa member";

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5 rounded-2xl border border-slate-100 bg-white p-8 shadow-xl">
        <div className="flex items-center gap-2 text-sm font-bold text-indigo-600">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
            C
          </span>
          Conexa
        </div>

        {loading && (
          <div className="flex items-center justify-center gap-2 py-8 text-xs font-medium text-slate-500">
            <LoaderCircle size={16} className="animate-spin" />
            Checking your invitation...
          </div>
        )}

        {!loading && invalidMsg && (
          <div className="space-y-3 py-4 text-center">
            <AlertCircle
              size={32}
              className="mx-auto text-rose-500"
            />
            <h1 className="text-lg font-bold text-slate-900">
              Invitation unavailable
            </h1>
            <p className="text-xs text-slate-500">{invalidMsg}</p>
            <Link
              to="/chat"
              className="inline-block text-xs font-semibold text-indigo-600 hover:underline"
            >
              Go to Conexa
            </Link>
          </div>
        )}

        {!loading && invite && (
          <>
            <div className="space-y-3 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
                <Users size={26} />
              </div>

              <h1 className="text-lg font-bold text-slate-900">
                Join "{groupName}"
              </h1>

              <p className="text-xs font-medium text-slate-500">
                <b>{inviterName}</b> invited you to this group.
                {group?.description ? ` ${group.description}` : ""}
              </p>

              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-600">
                <ShieldCheck size={12} />
                Secure Chat
              </span>
            </div>

            {error && (
              <p
                role="alert"
                className="flex items-center justify-center gap-1.5 text-center text-xs font-semibold text-rose-600"
              >
                <AlertCircle size={14} />
                {error}
              </p>
            )}

            {success && (
              <p className="text-center text-xs font-semibold text-emerald-600">
                {success}
              </p>
            )}

            <div className="space-y-3">
              <button
                type="button"
                onClick={acceptInvite}
                disabled={joining}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-xs font-semibold text-white shadow-md hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {joining && (
                  <LoaderCircle size={15} className="animate-spin" />
                )}
                {joining ? "Joining group..." : "Join group as guest"}
              </button>

              <p className="text-center text-[11px] leading-5 text-slate-500">
                Guest joining is intended for local development testing.
                Your browser will reuse its saved guest identity.
              </p>

              <div className="border-t border-slate-100 pt-3">
                <p className="mb-3 text-center text-xs text-slate-500">
                  Prefer to use an account?
                </p>

                <button
                  type="button"
                  onClick={() => openAuth("/register")}
                  className="w-full rounded-xl bg-slate-100 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  Create an account
                </button>

                <button
                  type="button"
                  onClick={() => openAuth("/login")}
                  className="mt-2 w-full rounded-xl py-2.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
                >
                  I already have an account
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}