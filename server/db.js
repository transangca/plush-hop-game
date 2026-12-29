// Lớp lưu trữ tương thích SQLite/PostgreSQL.
// - Mặc định: node:sqlite (không cần cài gói) cho local/test.
// - Khi có DB_URL (Render + Neon Free): dùng PostgreSQL miễn phí vĩnh viễn, bền qua mọi restart.
import { DatabaseSync } from 'node:sqlite'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { config } from './config.js'

const isPg = !!config.dbUrl

let pg = null
let raw = null

if (isPg) {
  const { Client } = await import('pg')
  pg = new Client({ connectionString: config.dbUrl, ssl: config.pg ? (config.pg === true ? { rejectUnauthorized: false } : config.pg) : false })
  await pg.connect()
} else {
  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true })
  raw = new DatabaseSync(config.dbPath)
  raw.exec('PRAGMA journal_mode = WAL')
  raw.exec('PRAGMA foreign_keys = ON')
}

function wrap(stmt) {
  return {
    get(...args) {
      const r = stmt.get(...args)
      return r && Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Uint8Array ? Buffer.from(v) : v]))
    },
    all(...args) {
      return stmt.all(...args).map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Uint8Array ? Buffer.from(v) : v])))
    },
    run(...args) {
      const r = stmt.run(...args)
      return { changes: Number(r.changes ?? 0), lastInsertRowid: r.lastInsertRowid }
    },
  }
}

export const db = {
  isPostgres: isPg,

  exec(sql) {
    if (isPg) return pg.query(sql)
    return raw.exec(sql)
  },

  prepare(sql) {
    if (isPg) {
      const converted = sql.replace(/\?/g, (_, offset, str) => '$' + (str.slice(0, offset).match(/\?/g) || []).length + 1)
      return {
        get(...args) { return pg.query(converted, args).then(r => r.rows[0] || null) },
        all(...args) { return pg.query(converted, args).then(r => r.rows) },
        run(...args) { return pg.query(converted, args).then(r => ({ changes: r.rowCount, lastInsertRowid: null })) },
      }
    }
    return wrap(raw.prepare(sql))
  },

  transaction(fn) {
    if (isPg) {
      return (async () => {
        await pg.query('BEGIN')
        try {
          const out = await fn()
          await pg.query('COMMIT')
          return out
        } catch (err) {
          await pg.query('ROLLBACK')
          throw err
        }
      })()
    }
    return (() => {
      raw.exec('BEGIN IMMEDIATE')
      try {
        const out = fn()
        raw.exec('COMMIT')
        return out
      } catch (err) {
        raw.exec('ROLLBACK')
        throw err
      }
    })()
  },
}

// Schema dùng chung cho cả SQLite và PostgreSQL (kiểu dữ liệu tương thích).
const SCHEMA = raw ? `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'player',
  balance INTEGER NOT NULL DEFAULT 0,
  total_topup INTEGER NOT NULL DEFAULT 0,
  total_spent INTEGER NOT NULL DEFAULT 0,
  play_count INTEGER NOT NULL DEFAULT 0,
  disabled INTEGER NOT NULL DEFAULT 0,
  must_change_password INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS topups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  method TEXT NOT NULL,
  amount INTEGER NOT NULL,
  usdt_amount REAL,
  tx_ref TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  reviewed_by INTEGER,
  reviewed_at TEXT,
  note TEXT,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delta INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  kind TEXT NOT NULL,
  ref_id INTEGER,
  note TEXT,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);
` : `
CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'player',
  balance BIGINT NOT NULL DEFAULT 0,
  total_topup BIGINT NOT NULL DEFAULT 0,
  total_spent BIGINT NOT NULL DEFAULT 0,
  play_count INTEGER NOT NULL DEFAULT 0,
  disabled INTEGER NOT NULL DEFAULT 0,
  must_change_password INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS topups (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  method TEXT NOT NULL,
  amount BIGINT NOT NULL,
  usdt_amount DOUBLE PRECISION,
  tx_ref TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  reviewed_by BIGINT,
  reviewed_at TEXT,
  note TEXT,
  created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS ledger (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delta BIGINT NOT NULL,
  balance_after BIGINT NOT NULL,
  kind TEXT NOT NULL,
  ref_id BIGINT,
  note TEXT,
  created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at BIGINT NOT NULL
);
`

export async function initSchema() {
  if (isPg) {
    for (const stmt of SCHEMA.split(';').map(s => s.trim()).filter(Boolean)) {
      await pg.query(stmt)
    }
  } else {
    raw.exec(SCHEMA)
  }
}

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

export async function getSetting(key, fallback = '') {
  const row = await db.prepare('SELECT value FROM settings WHERE key = ?').get(key)
  return row?.value ?? fallback
}

export async function setSetting(key, value) {
  await db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, String(value))
}

// Tạo admin lần đầu nếu chưa có; không bao giờ tự cấp quyền admin cho người chơi đăng ký.
export async function ensureAdmin() {
  if (!config.adminPassword) return
  const existingAdmin = await db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get()
  if (!existingAdmin) {
    await db.prepare(`INSERT INTO users (username, password_hash, role, must_change_password, created_at)
                VALUES (?, ?, 'admin', 0, ?)`).run(config.adminUsername, scryptHash(config.adminPassword), Date.now())
  }
}
