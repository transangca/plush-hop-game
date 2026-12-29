// Kho dữ liệu SQLite dựa trên node:sqlite (có sẵn từ Node 22.5+), không cần package ngoài.
import { DatabaseSync } from 'node:sqlite'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { config } from './config.js'

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true })
const raw = new DatabaseSync(config.dbPath)
raw.exec('PRAGMA journal_mode = WAL')
raw.exec('PRAGMA foreign_keys = ON')
raw.exec('PRAGMA busy_timeout = 5000')

// Bọc API giống better-sqlite3 để phần còn lại của mã nguồn dùng chung.
function wrap(stmt) {
  return {
    run(...args) {
      const info = stmt.run(...args.map(norm))
      return { changes: Number(info.changes), lastInsertRowid: Number(info.lastInsertRowid) }
    },
    get(...args) { return stmt.get(...args.map(norm)) ?? undefined },
    all(...args) { return stmt.all(...args.map(norm)) },
  }
}
function norm(v) {
  if (v === undefined) return null
  if (typeof v === 'bigint') return Number(v)
  return v
}
export const db = {
  exec: sql => raw.exec(sql),
  prepare(sql) { return wrap(raw.prepare(sql)) },
  transaction(fn) {
    return (...args) => {
      raw.exec('BEGIN IMMEDIATE')
      try {
        const result = fn(...args)
        raw.exec('COMMIT')
        return result
      } catch (err) {
        raw.exec('ROLLBACK')
        throw err
      }
    }
  },
  close: () => raw.close(),
}

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('player','admin')) DEFAULT 'player',
  balance INTEGER NOT NULL DEFAULT 0 CHECK(balance >= 0),
  total_spent INTEGER NOT NULL DEFAULT 0,
  total_topup INTEGER NOT NULL DEFAULT 0,
  play_count INTEGER NOT NULL DEFAULT 0,
  must_change_password INTEGER NOT NULL DEFAULT 0,
  disabled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS topups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK(method IN ('vietqr','usdt')),
  amount INTEGER NOT NULL CHECK(amount > 0),
  usdt_amount REAL,
  tx_ref TEXT,
  status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected','expired')) DEFAULT 'pending',
  note TEXT,
  reviewed_by INTEGER REFERENCES users(id),
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_topups_user ON topups(user_id, status);
CREATE INDEX IF NOT EXISTS idx_topups_status ON topups(status, created_at);

CREATE TABLE IF NOT EXISTS ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delta INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('topup_vietqr','topup_usdt','play','admin_adjust')),
  ref_id INTEGER,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ledger_user ON ledger(user_id, id DESC);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);
`)

export function scryptHash(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `scrypt$${salt}$${derived}`
}

export function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$')
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false
  const derived = crypto.scryptSync(password, parts[1], 64)
  const expected = Buffer.from(parts[2], 'hex')
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected)
}

export function newToken() {
  return crypto.randomBytes(32).toString('base64url')
}

export function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex')
}

export function getSetting(key, fallback = '') {
  return db.prepare('SELECT value FROM settings WHERE key = ?').get(key)?.value ?? fallback
}

export function setSetting(key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, String(value))
}

// Tạo admin lần đầu nếu chưa có; không bao giờ tự cấp quyền admin cho người chơi đăng ký.
if (config.adminPassword) {
  const existingAdmin = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get()
  if (!existingAdmin) {
    db.prepare(`INSERT INTO users (username, password_hash, role, must_change_password)
                VALUES (?, ?, 'admin', 0)`).run(config.adminUsername, scryptHash(config.adminPassword))
  }
}
