import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.js';

export const SESSION_COOKIE_NAME = 'office_maps_sid';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 dni

export interface AuthUser {
  id: number;
  username: string;
  role: string;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
  csrfToken?: string;
  sessionTokenHash?: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

// Stały hash pomocniczy zapobiegający enumeracji loginów przez pomiar czasu odpowiedzi (timing attack)
export const DUMMY_PASSWORD_HASH = hashPassword('dummy-anti-timing-enumeration-secret');

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  const actualBuf = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSession(userId: number): { token: string; csrfToken: string; expiresAt: number } {
  // Oczyść wygasłe sesje
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());

  const token = crypto.randomBytes(32).toString('hex');
  const csrfToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(token);
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const now = new Date().toISOString();

  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, csrf_token, expires_at, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(tokenHash, userId, csrfToken, expiresAt, now);

  return { token, csrfToken, expiresAt };
}

export function setSessionCookie(req: Request, res: Response, token: string, expiresAt: number) {
  const isSecure = req.secure || process.env.COOKIE_SECURE === 'true';
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure,
    path: '/',
    expires: new Date(expiresAt)
  });
}

export function clearSessionCookie(req: Request, res: Response) {
  const isSecure = req.secure || process.env.COOKIE_SECURE === 'true';
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure,
    path: '/'
  });
}

export function getSessionFromRequest(req: Request): { user: AuthUser; csrfToken: string; tokenHash: string } | null {
  const token = req.cookies?.[SESSION_COOKIE_NAME];
  if (!token || typeof token !== 'string' || token.length < 32) return null;

  const tokenHash = hashSessionToken(token);
  const row = db.prepare(`
    SELECT s.token_hash, s.csrf_token, s.expires_at, u.id, u.username, u.role
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `).get(tokenHash) as {
    token_hash: string;
    csrf_token: string;
    expires_at: number;
    id: number;
    username: string;
    role: string;
  } | undefined;

  if (!row) return null;
  if (row.expires_at < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  return {
    user: { id: row.id, username: row.username, role: row.role },
    csrfToken: row.csrf_token,
    tokenHash: row.token_hash
  };
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const session = getSessionFromRequest(req);
  if (!session) {
    res.status(401).json({ error: 'Wymagane zalogowanie' });
    return;
  }
  req.user = session.user;
  req.csrfToken = session.csrfToken;
  req.sessionTokenHash = session.tokenHash;
  next();
}

export function requireWriteAccess(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'editor')) {
    res.status(403).json({ error: 'Twoje konto ma wyłącznie uprawnienia do podglądu (Viewer).' });
    return;
  }
  next();
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Wymagane uprawnienia administratora.' });
    return;
  }
  next();
}

export function requireCsrf(req: AuthedRequest, res: Response, next: NextFunction) {
  const headerToken = req.get('x-csrf-token');
  const expected = req.csrfToken;
  if (!headerToken || !expected) {
    res.status(403).json({ error: 'Brak prawidłowego tokenu CSRF' });
    return;
  }
  const a = Buffer.from(headerToken);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(403).json({ error: 'Nieprawidłowy token CSRF' });
    return;
  }
  next();
}
