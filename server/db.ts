import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(PROJECT_ROOT, 'data');
export const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'office-maps.db');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    csrf_token TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS buildings (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    address TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS rooms (
    id TEXT PRIMARY KEY,
    building_id TEXT NOT NULL DEFAULT 'bld_main',
    name TEXT NOT NULL,
    floor_number INTEGER NOT NULL DEFAULT 1,
    description TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS room_states (
    room_id TEXT PRIMARY KEY,
    state_json TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
`);

function ensureRoomColumns() {
  const cols = db.prepare('PRAGMA table_info(rooms)').all() as Array<{ name: string }>;
  const names = new Set(cols.map((c) => c.name));
  if (!names.has('building_id')) {
    db.exec("ALTER TABLE rooms ADD COLUMN building_id TEXT NOT NULL DEFAULT 'bld_main'");
  }
  if (!names.has('floor_number')) {
    db.exec('ALTER TABLE rooms ADD COLUMN floor_number INTEGER NOT NULL DEFAULT 1');
  }
  if (!names.has('description')) {
    db.exec("ALTER TABLE rooms ADD COLUMN description TEXT NOT NULL DEFAULT ''");
  }
}

function ensureDefaultBuildingAndMigration() {
  ensureRoomColumns();
  const now = new Date().toISOString();

  const bldCount = db.prepare('SELECT COUNT(*) as cnt FROM buildings').get() as { cnt: number };
  if (bldCount.cnt === 0) {
    db.prepare(
      'INSERT INTO buildings (id, name, address, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run('bld_main', 'Siedziba Główna', 'Główny budynek biurowy', 'Domyślny budynek organizacji', now, now);
  }

  const roomCountRow = db.prepare('SELECT COUNT(*) as cnt FROM rooms').get() as { cnt: number };
  if (roomCountRow.cnt > 0) return;

  const legacyRoomsFile = path.join(DATA_DIR, 'rooms.json');
  const legacyRoomsDir = path.join(DATA_DIR, 'rooms');

  let rooms: Array<{ id: string; name: string }> = [
    { id: 'room_default', name: 'Główne Biuro IT (Piętro 1)' }
  ];

  if (fs.existsSync(legacyRoomsFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(legacyRoomsFile, 'utf-8'));
      if (Array.isArray(parsed) && parsed.length > 0) {
        rooms = parsed.filter((r) => r && typeof r.id === 'string' && typeof r.name === 'string');
      }
    } catch {
      // fallback
    }
  }

  const insertRoom = db.prepare(
    'INSERT OR IGNORE INTO rooms (id, building_id, name, floor_number, description, sort_order, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  const insertState = db.prepare(
    'INSERT OR IGNORE INTO room_states (room_id, state_json, updated_at) VALUES (?, ?, ?)'
  );

  db.exec('BEGIN');
  try {
    rooms.forEach((room, idx) => {
      insertRoom.run(room.id, 'bld_main', room.name, idx + 1, '', idx, now);
      const stateFile = path.join(legacyRoomsDir, `${room.id.replace(/[^a-zA-Z0-9_-]/g, '')}.json`);
      if (fs.existsSync(stateFile)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(stateFile, 'utf-8'));
          if (parsed && Array.isArray(parsed.elements)) {
            insertState.run(room.id, JSON.stringify(parsed), now);
          }
        } catch {
          // ignore
        }
      }
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[SQLite] Błąd migracji danych:', err);
  }
}

ensureDefaultBuildingAndMigration();
