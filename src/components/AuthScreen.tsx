import React, { useState } from 'react';
import { api } from '../services/api';
import type { AuthSessionState } from '../types/map';

interface AuthScreenProps {
  needsSetup: boolean;
  onAuthenticated: (session: AuthSessionState) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ needsSetup, onAuthenticated }) => {
  const [username, setUsername] = useState(needsSetup ? 'admin' : '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (needsSetup && password !== confirmPassword) {
      setError('Hasła nie są identyczne.');
      return;
    }

    setLoading(true);
    try {
      const session = needsSetup
        ? await api.setupAdmin(username, password)
        : await api.login(username, password);
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Błąd autoryzacji.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-logo">
          <span className="logo-mark">◫</span>
          <div>
            <h1>Office IT Maps</h1>
            <p className="auth-subtitle">
              {needsSetup
                ? 'Utwórz główne konto administratora systemu'
                : 'Zaloguj się, aby zarządzać budynkami, piętrami i infrastrukturą IT'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label htmlFor="auth-username">Nazwa użytkownika</label>
            <input
              id="auth-username"
              type="text"
              className="form-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="np. admin"
              autoComplete="username"
              required
              minLength={3}
              maxLength={32}
            />
          </div>

          <div className="form-group">
            <label htmlFor="auth-password">Hasło</label>
            <input
              id="auth-password"
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={needsSetup ? 'Minimum 8 znaków' : 'Wpisz hasło'}
              autoComplete={needsSetup ? 'new-password' : 'current-password'}
              required
              minLength={needsSetup ? 8 : 1}
              maxLength={128}
            />
          </div>

          {needsSetup && (
            <div className="form-group">
              <label htmlFor="auth-password-confirm">Powtórz hasło</label>
              <input
                id="auth-password-confirm"
                type="password"
                className="form-input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Powtórz hasło"
                autoComplete="new-password"
                required
                minLength={8}
              />
            </div>
          )}

          {error && <div className="auth-error">{error}</div>}

          <button type="submit" className="btn btn-primary auth-submit" disabled={loading}>
            {loading
              ? 'Przetwarzanie...'
              : needsSetup
                ? '🔐 Utwórz konto administratora'
                : '🔑 Zaloguj się'}
          </button>
        </form>

        <div className="auth-security-badges">
          <span>Helmet CSP</span>
          <span>scrypt + HttpOnly</span>
          <span>SQLite WAL</span>
          <span>CSRF + Zod</span>
        </div>
      </div>
    </div>
  );
};
