import React, { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { api, setSession } from '../../lib/Api.js';

export default function AuthForm({ defaultMode = 'signup', onSuccess }) {
  const [mode, setMode] = useState(defaultMode);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isSignup = mode === 'signup';

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);

    try {
      const body = isSignup
        ? {
            name: name.trim(),
            username: username.trim().toLowerCase(),
            email: email.trim().toLowerCase(),
            password,
          }
        : {
            email: email.trim().toLowerCase(),
            password,
          };

      const data = await api(
        isSignup ? '/auth/register' : '/auth/login',
        {
          method: 'POST',
          body,
          auth: false,
        }
      );

      setSession(data.token, data.user);

      if (onSuccess) {
        await onSuccess(data.user);
      }
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-medium focus:outline-none focus:border-indigo-500';

  const labelCls =
    'block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1';

  return (
    <form onSubmit={submit} className="space-y-3">
      {isSignup && (
        <>
          <div>
            <label className={labelCls} htmlFor="conexa-name">
              Full name
            </label>
            <input
              id="conexa-name"
              className={inputCls}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Alex Morgan"
              autoComplete="name"
              minLength={2}
              maxLength={80}
              required
            />
          </div>

          <div>
            <label className={labelCls} htmlFor="conexa-username">
              Username
            </label>
            <input
              id="conexa-username"
              className={inputCls}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. alex_morgan"
              autoComplete="username"
              minLength={3}
              maxLength={30}
              pattern="[A-Za-z0-9_]+"
              title="Use only letters, numbers, and underscores."
              required
            />
            <p className="mt-1 text-[10px] text-slate-500">
              Use 3–30 letters, numbers, or underscores.
            </p>
          </div>
        </>
      )}

      <div>
        <label className={labelCls} htmlFor="conexa-email">
          Email
        </label>
        <input
          id="conexa-email"
          className={inputCls}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          maxLength={150}
          required
        />
      </div>

      <div>
        <label className={labelCls} htmlFor="conexa-password">
          Password
        </label>
        <input
          id="conexa-password"
          className={inputCls}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 6 characters"
          autoComplete={isSignup ? 'new-password' : 'current-password'}
          minLength={6}
          maxLength={128}
          required
        />
      </div>

      {error && (
        <p
          role="alert"
          className="text-[11px] font-semibold text-rose-600 flex items-center gap-1.5"
        >
          <AlertCircle size={13} />
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-300 text-white font-semibold py-2.5 rounded-xl text-xs shadow-md"
      >
        {busy
          ? 'Please wait...'
          : isSignup
            ? 'Create account'
            : 'Log in'}
      </button>

      <p className="text-center text-[11px] text-slate-500 font-medium">
        {isSignup ? 'Already have an account?' : 'New to Conexa?'}{' '}
        <button
          type="button"
          onClick={() => {
            setMode(isSignup ? 'login' : 'signup');
            setError('');
          }}
          className="text-indigo-600 font-semibold hover:underline"
        >
          {isSignup ? 'Log in' : 'Create an account'}
        </button>
      </p>
    </form>
  );
}