import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { db, DB_PATH } from './db.js';
import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  verifyPassword,
  createSession,
  setSessionCookie,
  clearSessionCookie,
  getSessionFromRequest,
  requireAuth,
  requireWriteAccess,
  requireAdmin,
  requireCsrf,
  type AuthedRequest
} from './security.js';
import {
  AuthSetupSchema,
  AuthLoginSchema,
  BuildingCreateSchema,
  BuildingUpdateSchema,
  ChangeOwnPasswordSchema,
  FloorCreateSchema,
  FloorUpdateSchema,
  IdSchema,
  RoomIdSchema,
  RoomsListSchema,
  RoomStateSchema,
  UserCreateSchema,
  UserUpdateSchema
} from './schemas.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(PROJECT_ROOT, 'dist');
const PORT = Number(process.env.PORT || 3000);

const IT_ASSET_TYPES = new Set([
  'pc_workstation',
  'laptop',
  'dual_monitor',
  'ultrawide_setup',
  'all_in_one',
  'pos_terminal',
  'server_rack',
  'network_switch',
  'router_firewall',
  'patch_panel',
  'nas_storage',
  'wifi_ap',
  'ups_battery',
  'printer',
  'plotter',
  'voip_phone',
  'tv_display',
  'cctv_camera',
  'access_reader',
  'ac_unit'
]);

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY === 'true' || process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"]
      }
    },
    crossOriginEmbedderPolicy: false
  })
);

app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Zbyt wiele prób logowania. Spróbuj ponownie za kilka minut.' }
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 400,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Przekroczono limit zapytań API.' }
});

app.use('/api', apiLimiter);

function hasAnyUsers(): boolean {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  return row.cnt > 0;
}

// --- PUBLICZNY STATUS ---
app.get('/api/status', (_req, res) => {
  res.json({ ok: true, storageType: 'sqlite', needsSetup: !hasAnyUsers() });
});

// --- AUTORYZACJA ---
app.get('/api/auth/me', (req, res) => {
  const needsSetup = !hasAnyUsers();
  const session = getSessionFromRequest(req);
  if (!session) {
    res.json({ authenticated: false, needsSetup, user: null, csrfToken: null });
    return;
  }
  res.json({
    authenticated: true,
    needsSetup: false,
    user: session.user,
    csrfToken: session.csrfToken
  });
});

app.post('/api/auth/setup', authLimiter, (req, res) => {
  if (hasAnyUsers()) {
    res.status(403).json({ error: 'Konto administratora zostało już skonfigurowane.' });
    return;
  }
  const requiredSetupToken = process.env.SETUP_TOKEN;
  if (requiredSetupToken) {
    const provided = String(req.get('x-setup-token') || req.body?.setupToken || '');
    const a = Buffer.from(provided);
    const b = Buffer.from(requiredSetupToken);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(403).json({ error: 'Wymagany prawidłowy token instalacyjny (SETUP_TOKEN).' });
      return;
    }
  }
  const parsed = AuthSetupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Nieprawidłowe dane.' });
    return;
  }

  const { username, password } = parsed.data;
  const now = new Date().toISOString();
  const result = db
    .prepare('INSERT INTO users (username, password_hash, role, created_at) VALUES (?, ?, ?, ?)')
    .run(username, hashPassword(password), 'admin', now);

  const userId = Number(result.lastInsertRowid);
  const session = createSession(userId);
  setSessionCookie(req, res, session.token, session.expiresAt);

  res.status(201).json({
    authenticated: true,
    user: { id: userId, username, role: 'admin' },
    csrfToken: session.csrfToken
  });
});

app.post('/api/auth/login', authLimiter, (req, res) => {
  const parsed = AuthLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Podaj nazwę użytkownika i hasło.' });
    return;
  }
  const { username, password } = parsed.data;
  const userRow = db
    .prepare('SELECT id, username, password_hash, role FROM users WHERE username = ?')
    .get(username) as { id: number; username: string; password_hash: string; role: string } | undefined;

  const passwordValid = verifyPassword(password, userRow ? userRow.password_hash : DUMMY_PASSWORD_HASH);
  if (!userRow || !passwordValid) {
    res.status(401).json({ error: 'Nieprawidłowy login lub hasło.' });
    return;
  }

  const session = createSession(userRow.id);
  setSessionCookie(req, res, session.token, session.expiresAt);

  res.json({
    authenticated: true,
    user: { id: userRow.id, username: userRow.username, role: userRow.role },
    csrfToken: session.csrfToken
  });
});

app.post('/api/auth/logout', requireAuth, requireCsrf, (req: AuthedRequest, res) => {
  if (req.sessionTokenHash) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.sessionTokenHash);
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.post('/api/auth/change-password', requireAuth, requireCsrf, (req: AuthedRequest, res) => {
  const parsed = ChangeOwnPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Nieprawidłowe dane.' });
    return;
  }
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user!.id) as
    | { password_hash: string }
    | undefined;
  if (!row || !verifyPassword(parsed.data.currentPassword, row.password_hash)) {
    res.status(401).json({ error: 'Obecne hasło jest nieprawidłowe.' });
    return;
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
    hashPassword(parsed.data.newPassword),
    req.user!.id
  );
  if (req.sessionTokenHash) {
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(
      req.user!.id,
      req.sessionTokenHash
    );
  }
  res.json({ success: true });
});

// --- ZARZĄDZANIE KONTAMI UŻYTKOWNIKÓW (TYLKO ADMIN) ---
app.get('/api/users', requireAuth, requireAdmin, (_req, res) => {
  const users = db
    .prepare('SELECT id, username, role, created_at as createdAt FROM users ORDER BY id ASC')
    .all();
  res.json({ users });
});

app.post('/api/users', requireAuth, requireAdmin, requireCsrf, (req, res) => {
  const parsed = UserCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Nieprawidłowe dane konta.' });
    return;
  }
  const { username, password, role } = parsed.data;
  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (exists) {
    res.status(409).json({ error: 'Użytkownik o takim loginie już istnieje.' });
    return;
  }
  const now = new Date().toISOString();
  const result = db
    .prepare('INSERT INTO users (username, password_hash, role, created_at) VALUES (?, ?, ?, ?)')
    .run(username, hashPassword(password), role, now);

  res.status(201).json({
    id: Number(result.lastInsertRowid),
    username,
    role,
    createdAt: now
  });
});

app.put('/api/users/:id', requireAuth, requireAdmin, requireCsrf, (req: AuthedRequest, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    res.status(400).json({ error: 'Nieprawidłowe ID użytkownika.' });
    return;
  }
  const parsed = UserUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Nieprawidłowe dane.' });
    return;
  }

  const target = db.prepare('SELECT id, role FROM users WHERE id = ?').get(targetId) as
    | { id: number; role: string }
    | undefined;
  if (!target) {
    res.status(404).json({ error: 'Nie znaleziono użytkownika.' });
    return;
  }

  // Ochrona przed odebraniem uprawnień ostatniemu administratorowi
  if (parsed.data.role && parsed.data.role !== 'admin' && target.role === 'admin') {
    const adminCount = db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'").get() as { cnt: number };
    if (adminCount.cnt <= 1) {
      res.status(400).json({ error: 'Nie można odebrać roli ostatniemu administratorowi.' });
      return;
    }
  }

  if (parsed.data.role) {
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(parsed.data.role, targetId);
  }
  if (parsed.data.password) {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(parsed.data.password), targetId);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetId);
  }

  res.json({ success: true });
});

app.delete('/api/users/:id', requireAuth, requireAdmin, requireCsrf, (req: AuthedRequest, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    res.status(400).json({ error: 'Nieprawidłowe ID użytkownika.' });
    return;
  }
  if (req.user?.id === targetId) {
    res.status(400).json({ error: 'Nie możesz usunąć własnego, aktualnie zalogowanego konta.' });
    return;
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(targetId);
  res.json({ success: true });
});

// --- STRONA BUDYNKÓW I PIĘTER (OVERVIEW + STATYSTYKI + MINIATURY) ---
app.get('/api/overview', requireAuth, (_req, res) => {
  const buildings = db
    .prepare('SELECT id, name, address, description, created_at, updated_at FROM buildings ORDER BY created_at ASC')
    .all() as Array<{
    id: string;
    name: string;
    address: string;
    description: string;
    created_at: string;
    updated_at: string;
  }>;

  const rooms = db
    .prepare(`
      SELECT r.id, r.building_id, r.name, r.floor_number, r.description, r.sort_order, r.updated_at, rs.state_json
      FROM rooms r
      LEFT JOIN room_states rs ON rs.room_id = r.id
      ORDER BY r.floor_number ASC, r.sort_order ASC, r.id ASC
    `)
    .all() as Array<{
    id: string;
    building_id: string;
    name: string;
    floor_number: number;
    description: string;
    sort_order: number;
    updated_at: string;
    state_json: string | null;
  }>;

  const floorsByBuilding = new Map<string, unknown[]>();
  let totalIT = 0;
  let totalActive = 0;
  let totalRepair = 0;
  let totalCables = 0;

  rooms.forEach((r) => {
    let elements: Array<{ type: string; x: number; y: number; width: number; height: number; props?: Record<string, unknown> }> = [];
    let cablesCount = 0;
    if (r.state_json) {
      try {
        const parsed = JSON.parse(r.state_json);
        elements = Array.isArray(parsed.elements) ? parsed.elements : [];
        cablesCount = Array.isArray(parsed.cables) ? parsed.cables.length : 0;
      } catch {
        // ignore
      }
    }

    const itAssets = elements.filter((e) => IT_ASSET_TYPES.has(e.type));
    const activeCount = itAssets.filter((e) => (e.props?.status || 'active') === 'active').length;
    const repairCount = itAssets.filter((e) => e.props?.status === 'repair').length;

    totalIT += itAssets.length;
    totalActive += activeCount;
    totalRepair += repairCount;
    totalCables += cablesCount;

    // Lekki podgląd geometrii do miniatury SVG na karcie piętra
    const preview = elements.slice(0, 220).map((e) => ({
      t: e.type,
      x: Math.round(e.x),
      y: Math.round(e.y),
      w: Math.round(e.width),
      h: Math.round(e.height),
      c: typeof e.props?.borderColor === 'string' ? e.props.borderColor : undefined,
      s: typeof e.props?.status === 'string' ? e.props.status : undefined
    }));

    const floorSummary = {
      id: r.id,
      buildingId: r.building_id,
      name: r.name,
      floorNumber: r.floor_number,
      description: r.description,
      updatedAt: r.updated_at,
      stats: {
        elements: elements.length,
        itAssets: itAssets.length,
        active: activeCount,
        repair: repairCount,
        cables: cablesCount
      },
      preview
    };

    const list = floorsByBuilding.get(r.building_id) || [];
    list.push(floorSummary);
    floorsByBuilding.set(r.building_id, list);
  });

  res.json({
    summary: {
      buildings: buildings.length,
      floors: rooms.length,
      itAssets: totalIT,
      active: totalActive,
      repair: totalRepair,
      cables: totalCables
    },
    buildings: buildings.map((b) => ({
      id: b.id,
      name: b.name,
      address: b.address,
      description: b.description,
      updatedAt: b.updated_at,
      floors: floorsByBuilding.get(b.id) || []
    }))
  });
});

// --- GLOBALNE WYSZUKIWANIE PO WSZYSTKICH BUDYNKACH I PIĘTRACH ---
app.get('/api/search', requireAuth, (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  if (!q || q.length < 2) {
    res.json({ results: [] });
    return;
  }

  const rows = db
    .prepare(`
      SELECT r.id as room_id, r.name as room_name, r.floor_number, b.name as building_name, rs.state_json
      FROM rooms r
      LEFT JOIN buildings b ON b.id = r.building_id
      LEFT JOIN room_states rs ON rs.room_id = r.id
    `)
    .all() as Array<{
    room_id: string;
    room_name: string;
    floor_number: number;
    building_name: string | null;
    state_json: string | null;
  }>;

  const results: unknown[] = [];

  for (const row of rows) {
    if (!row.state_json) continue;
    try {
      const parsed = JSON.parse(row.state_json);
      const elements = Array.isArray(parsed.elements) ? parsed.elements : [];
      for (const el of elements) {
        if (!IT_ASSET_TYPES.has(el.type)) continue;
        const p = el.props || {};
        const hay = [p.employee, p.department, p.model, p.serialNumber, p.ipAddress, p.macAddress, p.switchPort]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (hay.includes(q)) {
          results.push({
            elementId: el.id,
            type: el.type,
            employee: p.employee || '',
            model: p.model || '',
            ipAddress: p.ipAddress || '',
            serialNumber: p.serialNumber || '',
            status: p.status || 'active',
            roomId: row.room_id,
            roomName: row.room_name,
            floorNumber: row.floor_number,
            buildingName: row.building_name || 'Budynek'
          });
          if (results.length >= 25) break;
        }
      }
    } catch {
      // ignore
    }
    if (results.length >= 25) break;
  }

  res.json({ results });
});

// --- CRUD BUDYNKÓW ---
app.post('/api/buildings', requireAuth, requireWriteAccess, requireCsrf, (req, res) => {
  const parsed = BuildingCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Nieprawidłowe dane budynku.' });
    return;
  }
  const id = 'bld_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 5);
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO buildings (id, name, address, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, parsed.data.name, parsed.data.address, parsed.data.description, now, now);

  res.status(201).json({ id, ...parsed.data, updatedAt: now, floors: [] });
});

app.put('/api/buildings/:id', requireAuth, requireWriteAccess, requireCsrf, (req, res) => {
  const idParsed = IdSchema.safeParse(req.params.id);
  const bodyParsed = BuildingUpdateSchema.safeParse(req.body);
  if (!idParsed.success || !bodyParsed.success) {
    res.status(400).json({ error: 'Nieprawidłowe dane budynku.' });
    return;
  }

  const existing = db.prepare('SELECT id, name, address, description FROM buildings WHERE id = ?').get(idParsed.data) as
    | { id: string; name: string; address: string; description: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Nie znaleziono budynku.' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE buildings SET name = ?, address = ?, description = ?, updated_at = ? WHERE id = ?').run(
    bodyParsed.data.name ?? existing.name,
    bodyParsed.data.address ?? existing.address,
    bodyParsed.data.description ?? existing.description,
    now,
    idParsed.data
  );

  res.json({ success: true });
});

app.delete('/api/buildings/:id', requireAuth, requireWriteAccess, requireCsrf, (req, res) => {
  const idParsed = IdSchema.safeParse(req.params.id);
  if (!idParsed.success) {
    res.status(400).json({ error: 'Nieprawidłowy ID budynku.' });
    return;
  }
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM buildings').get() as { cnt: number };
  if (countRow.cnt <= 1) {
    res.status(400).json({ error: 'Nie można usunąć ostatniego budynku.' });
    return;
  }

  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM rooms WHERE building_id = ?').run(idParsed.data);
    db.prepare('DELETE FROM buildings WHERE id = ?').run(idParsed.data);
    db.exec('COMMIT');
    res.json({ success: true });
  } catch {
    db.exec('ROLLBACK');
    res.status(500).json({ error: 'Błąd usuwania budynku.' });
  }
});

// --- CRUD PIĘTER / POMIESZCZEŃ ---
app.post('/api/floors', requireAuth, requireWriteAccess, requireCsrf, (req, res) => {
  const parsed = FloorCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Nieprawidłowe dane piętra.' });
    return;
  }

  const { buildingId, name, floorNumber, description, template, cloneFromRoomId } = parsed.data;
  const bld = db.prepare('SELECT id FROM buildings WHERE id = ?').get(buildingId);
  if (!bld) {
    res.status(404).json({ error: 'Wybrany budynek nie istnieje.' });
    return;
  }

  const id = 'room_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 5);
  const now = new Date().toISOString();

  db.exec('BEGIN');
  try {
    db.prepare(
      'INSERT INTO rooms (id, building_id, name, floor_number, description, sort_order, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(id, buildingId, name, floorNumber, description, floorNumber, now);

    if (template === 'clone' && cloneFromRoomId) {
      const source = db.prepare('SELECT state_json FROM room_states WHERE room_id = ?').get(cloneFromRoomId) as
        | { state_json: string }
        | undefined;
      if (source) {
        db.prepare('INSERT INTO room_states (room_id, state_json, updated_at) VALUES (?, ?, ?)').run(
          id,
          source.state_json,
          now
        );
      }
    }
    db.exec('COMMIT');
    res.status(201).json({ id, buildingId, name, floorNumber, description, template });
  } catch {
    db.exec('ROLLBACK');
    res.status(500).json({ error: 'Błąd tworzenia piętra.' });
  }
});

app.put('/api/floors/:roomId', requireAuth, requireWriteAccess, requireCsrf, (req, res) => {
  const idParsed = RoomIdSchema.safeParse(req.params.roomId);
  const bodyParsed = FloorUpdateSchema.safeParse(req.body);
  if (!idParsed.success || !bodyParsed.success) {
    res.status(400).json({ error: 'Nieprawidłowe dane piętra.' });
    return;
  }

  const existing = db
    .prepare('SELECT id, building_id, name, floor_number, description FROM rooms WHERE id = ?')
    .get(idParsed.data) as
    | { id: string; building_id: string; name: string; floor_number: number; description: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Nie znaleziono piętra.' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(
    'UPDATE rooms SET building_id = ?, name = ?, floor_number = ?, description = ?, updated_at = ? WHERE id = ?'
  ).run(
    bodyParsed.data.buildingId ?? existing.building_id,
    bodyParsed.data.name ?? existing.name,
    bodyParsed.data.floorNumber ?? existing.floor_number,
    bodyParsed.data.description ?? existing.description,
    now,
    idParsed.data
  );

  res.json({ success: true });
});

// --- KOMPATYBILNOŚĆ LISTY POKOI ---
app.get('/api/rooms', requireAuth, (_req, res) => {
  const rows = db
    .prepare('SELECT id, building_id as buildingId, name, floor_number as floorNumber, description FROM rooms ORDER BY building_id ASC, floor_number ASC, sort_order ASC')
    .all();
  res.json(rows);
});

app.post('/api/rooms', requireAuth, requireWriteAccess, requireCsrf, (req, res) => {
  const parsed = RoomsListSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Nieprawidłowa lista pomieszczeń.' });
    return;
  }
  const now = new Date().toISOString();
  const upsert = db.prepare(`
    INSERT INTO rooms (id, building_id, name, floor_number, sort_order, updated_at)
    VALUES (?, 'bld_main', ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET name = excluded.name, sort_order = excluded.sort_order, updated_at = excluded.updated_at
  `);

  db.exec('BEGIN');
  try {
    parsed.data.forEach((room, idx) => upsert.run(room.id, room.name, idx + 1, idx, now));
    db.exec('COMMIT');
    res.json({ success: true, count: parsed.data.length });
  } catch {
    db.exec('ROLLBACK');
    res.status(500).json({ error: 'Błąd zapisu pomieszczeń.' });
  }
});

app.delete('/api/rooms/:roomId', requireAuth, requireWriteAccess, requireCsrf, (req, res) => {
  const idParsed = RoomIdSchema.safeParse(req.params.roomId);
  if (!idParsed.success) {
    res.status(400).json({ error: 'Nieprawidłowy ID pomieszczenia.' });
    return;
  }
  db.prepare('DELETE FROM rooms WHERE id = ?').run(idParsed.data);
  res.json({ success: true });
});

// --- STAN POMIESZCZENIA ---
app.get('/api/room/:roomId', requireAuth, (req, res) => {
  const idParsed = RoomIdSchema.safeParse(req.params.roomId);
  if (!idParsed.success) {
    res.status(400).json({ error: 'Nieprawidłowy ID pomieszczenia.' });
    return;
  }

  const row = db
    .prepare('SELECT state_json, updated_at FROM room_states WHERE room_id = ?')
    .get(idParsed.data) as { state_json: string; updated_at: string } | undefined;

  if (!row) {
    res.status(404).json({ error: 'Brak zapisanego stanu dla tego pomieszczenia.' });
    return;
  }

  try {
    const data = JSON.parse(row.state_json);
    res.json({ ...data, roomId: idParsed.data, savedAt: row.updated_at });
  } catch {
    res.status(500).json({ error: 'Uszkodzony zapis stanu pomieszczenia.' });
  }
});

app.post('/api/room/:roomId', requireAuth, requireWriteAccess, requireCsrf, (req, res) => {
  const idParsed = RoomIdSchema.safeParse(req.params.roomId);
  if (!idParsed.success) {
    res.status(400).json({ error: 'Nieprawidłowy ID pomieszczenia.' });
    return;
  }
  const stateParsed = RoomStateSchema.safeParse(req.body);
  if (!stateParsed.success) {
    res.status(400).json({ error: 'Nieprawidłowe dane mapy.', details: stateParsed.error.issues.slice(0, 3) });
    return;
  }

  const roomId = idParsed.data;
  const now = new Date().toISOString();
  const payload = { ...stateParsed.data, roomId, savedAt: now };

  db.prepare('INSERT OR IGNORE INTO rooms (id, building_id, name, floor_number, sort_order, updated_at) VALUES (?, \'bld_main\', ?, 1, 99, ?)').run(
    roomId,
    roomId,
    now
  );
  db.prepare('UPDATE rooms SET updated_at = ? WHERE id = ?').run(now, roomId);
  db.prepare(`
    INSERT INTO room_states (room_id, state_json, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(room_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at
  `).run(roomId, JSON.stringify(payload), now);

  res.json({ success: true, savedAt: now });
});

// --- SERWOWANIE ZBUDOWANEGO FRONTENDU REACT (dist/) ---
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      next();
      return;
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[Server Error]', err);
  res.status(500).json({ error: 'Wewnętrzny błąd serwera.' });
});

const server = app.listen(PORT, () => {
  console.log('====================================================');
  console.log(' Office IT Maps v2.1 (React + TS + Express + SQLite)');
  console.log(` Adres aplikacji: http://localhost:${PORT}`);
  console.log(` Baza SQLite:     ${DB_PATH}`);
  console.log(' Moduły:          Budynki & Piętra, CAD Mapa, Security');
  console.log('====================================================');
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`[Błąd] Port ${PORT} jest już zajęty.`);
    process.exit(1);
  }
  console.error('Błąd serwera:', err);
});
