import React, { useMemo, useState } from 'react';
import { api } from '../services/api';
import type { AuthSessionState } from '../types/map';

interface AuthScreenProps {
  needsSetup: boolean;
  isLightTheme: boolean;
  onToggleTheme: () => void;
  onAuthenticated: (session: AuthSessionState) => void;
}

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: '', color: 'transparent' };
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score++;

  const map = [
    { label: 'Za krótkie', color: '#f43f5e' },
    { label: 'Podstawowe', color: '#f59e0b' },
    { label: 'Dobre', color: '#14b8a6' },
    { label: 'Silne', color: '#10b981' },
    { label: 'Bardzo silne', color: '#10b981' }
  ];
  return { score: Math.max(1, score), ...map[score] };
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  needsSetup,
  isLightTheme,
  onToggleTheme,
  onAuthenticated
}) => {
  const [username, setUsername] = useState(needsSetup ? 'admin' : '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (needsSetup && password !== confirmPassword) {
      setError('Wpisane hasła nie są identyczne.');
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
      <div className="auth-grid-bg" aria-hidden="true" />

      <div className="auth-shell">
        {/* LEWA KOLUMNA: WIZUALIZACJA ARCHITEKTONICZNA / CAD */}
        <div className="auth-showcase">
          <div className="auth-brand-row">
            <span className="logo-mark">◫</span>
            <span className="auth-brand-name">Office IT Maps</span>
            <span className="badge-tag">v2.1 CAD</span>
          </div>

          <div className="auth-blueprint-preview" aria-hidden="true">
            <svg viewBox="0 0 360 190" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* Strefy */}
              <rect x="16" y="16" width="195" height="158" rx="8" fill="rgba(16,185,129,0.06)" stroke="#10b981" strokeOpacity="0.45" strokeDasharray="5 4" />
              <rect x="224" y="16" width="120" height="158" rx="8" fill="rgba(20,184,166,0.06)" stroke="#14b8a6" strokeOpacity="0.45" strokeDasharray="5 4" />
              {/* Ściany */}
              <path d="M12 12H348V178H12V12Z" stroke="currentColor" strokeOpacity="0.35" strokeWidth="4" />
              <line x1="218" y1="12" x2="218" y2="112" stroke="currentColor" strokeOpacity="0.35" strokeWidth="4" />
              <line x1="218" y1="146" x2="218" y2="178" stroke="currentColor" strokeOpacity="0.35" strokeWidth="4" />
              {/* Łuk drzwi */}
              <path d="M218 112A34 34 0 0 0 184 146" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="3 3" />
              <line x1="218" y1="146" x2="184" y2="146" stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" />
              {/* Trasy kablowe 90° */}
              <path d="M284 56H152V66" stroke="#14b8a6" strokeWidth="2" strokeLinecap="round" />
              <path d="M284 56H72V66" stroke="#14b8a6" strokeWidth="2" strokeLinecap="round" />
              <path d="M284 56V132" stroke="#a855f7" strokeWidth="2" strokeDasharray="4 3" />
              {/* Węzły sprzętu */}
              <rect x="264" y="38" width="40" height="36" rx="6" fill="#12151b" stroke="#10b981" strokeWidth="2" />
              <circle cx="284" cy="56" r="4" fill="#10b981" />
              <rect x="264" y="118" width="40" height="32" rx="6" fill="#12151b" stroke="#a855f7" strokeWidth="2" />
              <rect x="50" y="66" width="44" height="28" rx="5" fill="#12151b" stroke="#14b8a6" strokeWidth="1.8" />
              <rect x="130" y="66" width="44" height="28" rx="5" fill="#12151b" stroke="#14b8a6" strokeWidth="1.8" />
              <rect x="50" y="120" width="44" height="28" rx="5" fill="#12151b" stroke="#10b981" strokeWidth="1.8" />
              <circle cx="88" cy="72" r="2.5" fill="#10b981" />
              <circle cx="168" cy="72" r="2.5" fill="#10b981" />
              <circle cx="88" cy="126" r="2.5" fill="#f59e0b" />
            </svg>
          </div>

          <div className="auth-hero-copy">
            <h2>Planuj piętra, sieć i sprzęt IT w jednym miejscu.</h2>
            <ul className="auth-feature-list">
              <li><span>◈</span> Interaktywne rzuty budynków i pięter w skali metrycznej</li>
              <li><span>◈</span> Topologia kabli 90° (LAN, Fiber, Zasilanie) i portów switchy</li>
              <li><span>◈</span> Lokalna baza SQLite z szyfrowaniem sesji i eksportem PNG/CSV</li>
            </ul>
          </div>
        </div>

        {/* PRAWA KOLUMNA: FORMULARZ */}
        <div className="auth-card">
          <div className="auth-card-topbar">
            <span className="auth-mode-pill">
              {needsSetup ? '● Pierwsza konfiguracja' : '● Panel logowania'}
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '4px 10px', fontSize: '0.74rem' }}
              onClick={onToggleTheme}
            >
              {isLightTheme ? 'Motyw ciemny' : 'Motyw jasny'}
            </button>
          </div>

          <div className="auth-card-heading">
            <h1>{needsSetup ? 'Utwórz konto administratora' : 'Witaj ponownie'}</h1>
            <p className="auth-subtitle">
              {needsSetup
                ? 'Skonfiguruj login i silne hasło, aby zabezpieczyć dostęp do planów budynków.'
                : 'Zaloguj się na swoje konto, aby przejść do budynków i edytora map.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="auth-form">
            <div className="form-group">
              <label htmlFor="auth-username">Nazwa użytkownika</label>
              <div className="auth-input-wrap">
                <input
                  id="auth-username"
                  type="text"
                  className="form-input auth-input"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="np. admin"
                  autoComplete="username"
                  autoFocus
                  required
                  minLength={3}
                  maxLength={32}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="auth-password">Hasło</label>
              <div className="auth-input-wrap">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input auth-input auth-input-pw"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={needsSetup ? 'Minimum 8 znaków' : 'Wpisz swoje hasło'}
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  required
                  minLength={needsSetup ? 8 : 1}
                  maxLength={128}
                />
                <button
                  type="button"
                  className="auth-pw-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  tabIndex={-1}
                >
                  {showPassword ? 'Ukryj' : 'Pokaż'}
                </button>
              </div>

              {needsSetup && password.length > 0 && (
                <div className="auth-strength">
                  <div className="auth-strength-bars">
                    {[1, 2, 3, 4].map((lvl) => (
                      <span
                        key={lvl}
                        style={{
                          background: strength.score >= lvl ? strength.color : 'var(--border-color-light)'
                        }}
                      />
                    ))}
                  </div>
                  <span className="auth-strength-label" style={{ color: strength.color }}>
                    {strength.label}
                  </span>
                </div>
              )}
            </div>

            {needsSetup && (
              <div className="form-group">
                <label htmlFor="auth-password-confirm">Powtórz hasło</label>
                <div className="auth-input-wrap">
                  <input
                    id="auth-password-confirm"
                    type={showPassword ? 'text' : 'password'}
                    className="form-input auth-input"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Wpisz hasło ponownie"
                    autoComplete="new-password"
                    required
                    minLength={8}
                  />
                </div>
              </div>
            )}

            {error && <div className="auth-error">{error}</div>}

            <button type="submit" className="btn btn-primary auth-submit" disabled={loading}>
              {loading
                ? 'Weryfikacja...'
                : needsSetup
                  ? 'Zapisz konto i otwórz aplikację →'
                  : 'Zaloguj się →'}
            </button>
          </form>

          <div className="auth-footer-note">
            {needsSetup ? (
              <span>Hasło zostanie zaszyfrowane algorytmem <code>scrypt</code> w lokalnej bazie SQLite.</span>
            ) : (
              <span>Nie pamiętasz hasła? Wpisz w terminalu projektu: <code>npm run reset-auth</code></span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
