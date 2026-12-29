import crypto from 'node:crypto'
import { db, sha256, newToken } from './db.js'
import { config } from './config.js'
import { HttpError } from './errors.js'

import { json } from './response.js'

export function originAllowed(origin) {
  if (!origin) return true
  const allowed = new Set([...config.allowedOrigins, config.GAME_ORIGIN, `http://localhost:${config.port}`, `http://127.0.0.1:${config.port}`])
  return allowed.has(origin)
}

export function securityHeaders(req, res) {
  res.setHeader('x-content-type-options', 'nosniff')
  res.setHeader('referrer-policy', 'no-referrer')
  res.setHeader('x-frame-options', 'DENY')
  const origin = req.headers.origin
  if (origin && originAllowed(origin)) {
    res.setHeader('access-control-allow-origin', origin)
    res.setHeader('access-control-allow-credentials', 'true')
    res.setHeader('vary', 'Origin')
  }
}

export async function checkRateLimit(key) {
  const now = Date.now()
  const row = await db.prepare('SELECT count, reset_at FROM rate_limits WHERE key = ?').get(key)
  if (!row || Number(row.reset_at) <= now) {
    await db.prepare('INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = excluded.reset_at')
      .run(key, now + config.rateLimitWindowMs)
    return true
  }
  if (Number(row.count) >= config.rateLimitMax) return false
  await db.prepare('UPDATE rate_limits SET count = count + 1 WHERE key = ?').run(key)
  return true
}

const COOKIE = 'plushhop_sid'
export function sessionCookie(token, maxAgeSec) {
  const parts = [`${COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAgeSec}`]
  if (config.cookieSecure) parts.push('Secure')
  return parts.join('; ')
}
export function clearSessionCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
}
export function readSessionToken(req) {
  const raw = req.headers.cookie || ''
  for (const part of raw.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name === COOKIE) return rest.join('=')
  }
  return ''
}

export async function createSession(res, userId) {
  const token = newToken()
  const maxAgeSec = config.sessionHours * 3600
  await db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .run(sha256(token), userId, Date.now() + maxAgeSec * 1000)
  res.setHeader('set-cookie', sessionCookie(token, maxAgeSec))
  return token
}

export async function destroySession(req, res) {
  const token = readSessionToken(req)
  if (token) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token))
  res.setHeader('set-cookie', clearSessionCookie())
}

export async function auth(req) {
  const token = readSessionToken(req)
  if (!token) return null
  const row = await db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
                          WHERE s.token_hash = ? AND s.expires_at > ?`).get(sha256(token), Date.now())
  if (!row || row.disabled) return null
  return row
}

export function publicUser(u) {
  return {
    id: u.id,
    username: u.username,
    role: u.role,
    balance: u.balance,
    playCost: config.playCost,
    totalSpent: u.total_spent,
    totalTopup: u.total_topup,
    playCount: u.play_count,
    mustChangePassword: !!u.must_change_password,
  }
}

export async function requireUser(req) {
  const u = await auth(req)
  if (!u) throw new HttpError(401, 'Vui lòng đăng nhập', 'AUTH_REQUIRED')
  return u
}

export async function requireAdmin(req) {
  const u = await requireUser(req)
  if (u.role !== 'admin') throw new HttpError(403, 'Cần quyền quản trị viên', 'ADMIN_REQUIRED')
  return u
}

export function csrfOk(req, body = {}) {
  const cookie = readSessionToken(req)
  const header = req.headers['x-csrf-token'] || body.csrfToken
  if (!cookie || !header) return false
  const a = Buffer.from(cookie), b = Buffer.from(String(header))
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}
