import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import type { AuthUser, ManagedUser, UserRole } from '../types/map';

interface UsersModalProps {
  open: boolean;
  currentUser: AuthUser;
  onClose: () => void;
}

const ROLE_LABELS: Record<UserRole, { name: string; desc: string; color: string }> = {
  admin: { name: 'Admin', desc: '', color: '#10b981' },
  editor: { name: 'Edytor', desc: '', color: '#14b8a6' },
  viewer: { name: 'Podgląd', desc: '', color: '#f59e0b' }
};

export const UsersModal: React.FC<UsersModalProps> = ({ open, currentUser, onClose }) => {
  const isAdmin = currentUser.role === 'admin';
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Nowe konto
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('editor');

  // Zmiana własnego hasła
  const [currPw, setCurrPw] = useState('');
  const [nextPw, setNextPw] = useState('');

  const loadUsers = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const list = await api.getUsers();
      setUsers(list);
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Błąd pobierania kont.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      setMsg(null);
      loadUsers();
    }
  }, [open, isAdmin]);

  if (!open) return null;

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await api.createUser({ username: newUsername, password: newPassword, role: newRole });
      setNewUsername('');
      setNewPassword('');
      setNewRole('editor');
      setMsg({ type: 'ok', text: `Utworzono konto "${newUsername}".` });
      await loadUsers();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Nie udało się utworzyć konta.' });
    }
  };

  const handleRoleChange = async (u: ManagedUser, role: UserRole) => {
    setMsg(null);
    try {
      await api.updateUser(u.id, { role });
      setMsg({ type: 'ok', text: `Zmieniono rolę użytkownika "${u.username}" na ${ROLE_LABELS[role].name}.` });
      await loadUsers();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Błąd zmiany roli.' });
    }
  };

  const handleResetUserPw = async (u: ManagedUser) => {
    const pw = prompt(`Podaj nowe hasło (min. 8 znaków) dla użytkownika "${u.username}":`);
    if (!pw) return;
    if (pw.length < 8) {
      setMsg({ type: 'err', text: 'Hasło musi mieć co najmniej 8 znaków.' });
      return;
    }
    try {
      await api.updateUser(u.id, { password: pw });
      setMsg({ type: 'ok', text: `Zresetowano hasło dla "${u.username}".` });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Błąd zmiany hasła.' });
    }
  };

  const handleDeleteUser = async (u: ManagedUser) => {
    if (!confirm(`Czy na pewno usunąć konto "${u.username}"?`)) return;
    setMsg(null);
    try {
      await api.deleteUser(u.id);
      setMsg({ type: 'ok', text: `Usunięto konto "${u.username}".` });
      await loadUsers();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Błąd usuwania konta.' });
    }
  };

  const handleChangeOwnPw = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await api.changeOwnPassword(currPw, nextPw);
      setCurrPw('');
      setNextPw('');
      setMsg({ type: 'ok', text: 'Twoje hasło zostało zmienione.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Błąd zmiany hasła.' });
    }
  };

  const myRoleInfo = ROLE_LABELS[currentUser.role] || ROLE_LABELS.editor;

  return (
    <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-window" style={{ maxWidth: 720, height: 'auto', maxHeight: '88dvh' }}>
        <div className="modal-header">
          <div className="modal-title">
            <span>Konta</span>
            <span className="badge-tag" style={{ color: myRoleInfo.color }}>
              {currentUser.username} · {myRoleInfo.name}
            </span>
          </div>
          <button className="btn-icon" style={{ border: 'none', fontSize: '1.2rem' }} onClick={onClose}>
            &times;
          </button>
        </div>

        <div className="modal-form-body" style={{ gap: 20 }}>
          {msg && (
            <div
              className={msg.type === 'err' ? 'auth-error' : 'info-banner-ok'}
            >
              {msg.text}
            </div>
          )}

          {isAdmin && (
            <>
              {/* TWORZENIE NOWEGO KONTA */}
              <div className="users-card-section">
                <h4 className="section-heading">Nowe konto</h4>
                <form onSubmit={handleCreateUser} className="users-create-grid">
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>Login</label>
                    <input
                      type="text"
                      className="form-input"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      placeholder="np. jan.kowalski"
                      minLength={3}
                      maxLength={32}
                      required
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>Hasło</label>
                    <input
                      type="password"
                      className="form-input"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min. 8 znaków"
                      minLength={8}
                      required
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>Rola</label>
                    <select
                      className="form-select"
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as UserRole)}
                    >
                      <option value="editor">Edytor</option>
                      <option value="viewer">Podgląd</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  <button type="submit" className="btn btn-primary" style={{ height: 34, alignSelf: 'end' }}>
                    Dodaj
                  </button>
                </form>
              </div>

              {/* LISTA ISTNIEJĄCYCH KONT */}
              <div className="users-card-section">
                <h4 className="section-heading">Użytkownicy ({users.length})</h4>
                {loading ? (
                  <div className="text-muted small">Ładowanie...</div>
                ) : (
                  <div className="users-list">
                    {users.map((u) => (
                      <div key={u.id} className="user-row-item">
                        <div className="user-row-main">
                          <strong>{u.username}</strong>
                          {u.id === currentUser.id && <span className="badge-tag">Ty</span>}

                        </div>
                        <div className="user-row-actions">
                          <select
                            className="form-select"
                            style={{ width: 'auto', padding: '4px 8px', fontSize: '0.76rem' }}
                            value={u.role}
                            onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                          >
                            <option value="admin">Admin</option>
                            <option value="editor">Edytor</option>
                            <option value="viewer">Podgląd</option>
                          </select>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: '4px 9px', fontSize: '0.74rem' }}
                            onClick={() => handleResetUserPw(u)}
                          >
                            Hasło
                          </button>
                          {u.id !== currentUser.id && (
                            <button
                              type="button"
                              className="btn btn-danger"
                              style={{ padding: '4px 9px', fontSize: '0.74rem' }}
                              onClick={() => handleDeleteUser(u)}
                            >
                              Usuń
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* ZMIANA WŁASNEGO HASŁA */}
          <div className="users-card-section">
            <h4 className="section-heading">Zmiana hasła</h4>
            <form onSubmit={handleChangeOwnPw} className="form-row" style={{ alignItems: 'flex-end' }}>
              <div className="form-group col-6" style={{ marginBottom: 0 }}>
                <label>Obecne hasło</label>
                <input
                  type="password"
                  className="form-input"
                  value={currPw}
                  onChange={(e) => setCurrPw(e.target.value)}
                  required
                />
              </div>
              <div className="form-group col-6" style={{ marginBottom: 0 }}>
                <label>Nowe hasło</label>
                <input
                  type="password"
                  className="form-input"
                  value={nextPw}
                  onChange={(e) => setNextPw(e.target.value)}
                  minLength={8}
                  required
                />
              </div>
              <button type="submit" className="btn btn-secondary" style={{ height: 34 }}>
Zapisz
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
