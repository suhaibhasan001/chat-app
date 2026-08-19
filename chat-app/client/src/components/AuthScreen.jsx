import { useState } from 'react';
import { getAvatarColor, getInitials } from '../utils/avatar';
import * as api from '../api';

function AuthScreen({ onAuthed, connectError }) {
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const trimmed = username.trim();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (trimmed.length === 0 || password.length === 0) return;

    setBusy(true);
    try {
      const fn = mode === 'login' ? api.login : api.register;
      const { token, username: confirmedUsername } = await fn(trimmed, password);
      onAuthed(token, confirmedUsername);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="join-shell">
      <form onSubmit={handleSubmit} className="join-card">
        <div className="join-logo">c</div>
        <h1>{mode === 'login' ? 'Welcome back' : 'Create an account'}</h1>
        <p className="join-sub">
          {mode === 'login' ? 'Log in to pick up your conversations.' : 'Sign up — takes a few seconds.'}
        </p>

        <div className="join-input-wrap">
          <span
            className="join-avatar-preview"
            style={{ background: trimmed ? getAvatarColor(trimmed) : undefined }}
          >
            {getInitials(trimmed)}
          </span>
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="join-input"
            maxLength={30}
            autoFocus
          />
        </div>

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="join-input join-input-password"
          minLength={mode === 'signup' ? 6 : undefined}
        />

        <button type="submit" className="join-btn" disabled={busy || trimmed.length === 0 || password.length === 0}>
          {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Sign up'}
        </button>

        <button
          type="button"
          className="auth-switch-btn"
          onClick={() => {
            setMode((m) => (m === 'login' ? 'signup' : 'login'));
            setError(null);
          }}
        >
          {mode === 'login' ? "Don't have an account? Sign up" : 'Already have an account? Log in'}
        </button>

        {error && <p className="join-error">{error}</p>}
        {connectError && !error && (
          <p className="join-error">Can't reach server: {connectError}</p>
        )}
      </form>
    </div>
  );
}

export default AuthScreen;
