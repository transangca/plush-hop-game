import { db, scryptHash, verifyPassword, sha256 } from './db.js'
import { config } from './config.js'
import { HttpError } from './errors.js'
import { createSession, destroySession, auth, publicUser, csrfOk, requireUser, requireAdmin, readSessionToken } from './http.js'
import { json } from './response.js'
import { getPaySettings, updateSettings, SETTING_LABELS } from './settings.js'
import { buildVietQrPayload, publicConfig } from './vietqr.js'
import crypto from 'node:crypto'

function userById(id) { return db.prepare('SELECT * FROM users WHERE id = ?').get(id) }

function assertCsrf(req, body) {
  if (!csrfOk(req, body)) throw new HttpError(403, 'Phiên không hợp lệ, vui lòng tải lại trang', 'CSRF_FAILED')
}

function validateUsername(value) {
  const name = String(value || '').trim()
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(name)) throw new HttpError(400, 'Tên đăng nhập: 3–32 ký tự, chỉ chữ/số/._-')
  return name
}

function validatePassword(value) {
  const password = String(value || '')
  if (password.length < 6 || password.length > 128) throw new HttpError(400, 'Mật khẩu phải từ 6 đến 128 ký tự')
  return password
}

function code() {
  return 'PH' + Date.now().toString(36).toUpperCase() + crypto.randomBytes(3).toString('hex').toUpperCase()
}

// Mỗi lượt chơi trừ đúng playCost, không tăng dần khi thua / không bán "lần cứu".
export async function playCharge(req, body) {
  assertCsrf(req, body)
  const actor = await auth(req)
  if (!actor) throw new HttpError(401, 'Vui lòng đăng nhập', 'AUTH_REQUIRED')
  const s = await getPaySettings()
  if (actor.role === 'player' && !s.gateEnabled) return { allowed: true, balance: actor.balance, cost: 0 }

  const cost = actor.role === 'admin' ? 0 : s.playCost
  if (actor.balance < cost) {
    throw new HttpError(402, `Cần ${cost} VND để bắt đầu lượt chơi. Ví hiện có ${actor.balance} VND.`, 'INSUFFICIENT_FUNDS')
  }
  const tx = await db.transaction(async () => {
    await db.prepare('UPDATE users SET balance = balance - ?, total_spent = total_spent + ?, play_count = play_count + 1 WHERE id = ?')
      .run(cost, cost, actor.id)
    const after = (await userById(actor.id)).balance
    await db.prepare(`INSERT INTO ledger (user_id, delta, balance_after, kind, note, created_at)
                VALUES (?, ?, ?, 'play', ?, ?)`).run(actor.id, -cost, after, 'Bắt đầu lượt chơi', Date.now())
    return after
  })
  return { allowed: true, balance: tx, cost }
}

export async function routes(req, res, pathname, body) {
  const method = req.method

  // ---- Cấu hình công khai (không lộ secret / địa chỉ admin) ----
  if (method === 'GET' && pathname === '/api/config') {
    const s = await getPaySettings()
    return json(res, 200, { ok: true, config: publicConfig(s) })
  }

  // ---- Đăng ký người chơi ----
  if (method === 'POST' && pathname === '/api/auth/register') {
    const username = validateUsername(body.username)
    const password = validatePassword(body.password)
    const s = await getPaySettings()
    if (await db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) {
      throw new HttpError(409, 'Tên đăng nhập đã tồn tại')
    }
    await db.prepare(`INSERT INTO users (username, password_hash, role, balance, created_at)
                             VALUES (?, ?, 'player', ?, ?)`).run(username, scryptHash(password), s.startingBalance, Date.now())
    const user = await userById(db.isPostgres
      ? (await db.prepare('SELECT id FROM users WHERE username = ?').get(username)).id
      : (await db.prepare('SELECT id FROM users WHERE username = ?').get(username)).id)
    return json(res, 201, { ok: true, user: publicUser(user), csrfToken: await createSession(res, user.id) })
  }

  // ---- Đăng nhập ----
  if (method === 'POST' && pathname === '/api/auth/login') {
    const username = validateUsername(body.username)
    const password = String(body.password || '')
    const user = await db.prepare('SELECT * FROM users WHERE username = ?').get(username)
    if (!user || !verifyPassword(password, user.password_hash) || user.disabled) {
      throw new HttpError(401, 'Tên đăng nhập hoặc mật khẩu không đúng')
    }
    return json(res, 200, { ok: true, user: publicUser(user), csrfToken: await createSession(res, user.id) })
  }

  if (method === 'POST' && pathname === '/api/auth/logout') {
    await destroySession(req, res)
    return json(res, 200, { ok: true })
  }

  if (method === 'GET' && pathname === '/api/me') {
    const user = await auth(req)
    const s = await getPaySettings()
    if (!user) return json(res, 200, { ok: true, user: null, config: publicConfig(s) })
    return json(res, 200, {
      ok: true,
      user: publicUser(user),
      config: publicConfig(s),
      csrfToken: readSessionToken(req),
    })
  }

  if (method === 'POST' && pathname === '/api/me/password') {
    const user = await requireUser(req)
    assertCsrf(req, body)
    const oldPassword = String(body.oldPassword || '')
    if (!verifyPassword(oldPassword, user.password_hash)) throw new HttpError(400, 'Mật khẩu hiện tại không đúng')
    const password = validatePassword(body.newPassword)
    await db.prepare(`UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?`)
      .run(scryptHash(password), user.id)
    await destroySession(req, res)
    return json(res, 200, { ok: true, message: 'Đã đổi mật khẩu, vui lòng đăng nhập lại' })
  }

  // ---- Tạo lệnh nạp VietQR / USDT ----
  if (method === 'POST' && pathname === '/api/topups') {
    const user = await requireUser(req)
    assertCsrf(req, body)
    const s = await getPaySettings()
    const methodType = body.method
    if (methodType !== 'vietqr' && methodType !== 'usdt') throw new HttpError(400, 'Phương thức nạp không hợp lệ')
    const amount = Number(body.amount)
    if (!Number.isInteger(amount) || amount < s.minTopupVnd || amount > s.maxTopupVnd) {
      throw new HttpError(400, `Số tiền nạp phải từ ${s.minTopupVnd} đến ${s.maxTopupVnd} VND`)
    }
    if ((methodType === 'vietqr' && !s.bankAccount) || (methodType === 'usdt' && !s.usdtAddress)) {
      throw new HttpError(503, 'Phương thức nạp này chưa được admin cấu hình')
    }
    const pending = (await db.prepare("SELECT COUNT(*) AS n FROM topups WHERE user_id = ? AND status = 'pending'").get(user.id)).n
    if (pending >= s.maxPending) {
      throw new HttpError(429, `Bạn đang có ${pending} lệnh nạp chờ duyệt. Vui lòng đợi xử lý trước khi tạo thêm.`)
    }
    const txRef = String(body.txRef || '').trim().slice(0, 120)
    let usdtAmount = null
    if (methodType === 'usdt') {
      usdtAmount = Math.round((amount / s.usdtRateVnd) * 100) / 100
      if (usdtAmount <= 0) throw new HttpError(400, 'Số USDT không hợp lệ')
    }
    const topupCode = code()
    const info = await db.prepare(`INSERT INTO topups (code, user_id, method, amount, usdt_amount, tx_ref, status, created_at)
                             VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`)
      .run(topupCode, user.id, methodType, amount, usdtAmount, txRef || null, Date.now())
    const payload = methodType === 'vietqr'
      ? buildVietQrPayload({ ...s, amount, code: topupCode })
      : ''
    return json(res, 201, {
      ok: true,
      topup: {
        id: info.lastInsertRowid, code: topupCode, method: methodType,
        amount, usdtAmount, txRef: txRef || null, status: 'pending',
      },
      vietQrPayload: payload,
      payTo: methodType === 'vietqr'
        ? { bankBin: s.bankBin, bankAccount: s.bankAccount, bankAccountName: s.bankAccountName }
        : { address: s.usdtAddress, network: s.usdtNetwork, amount: usdtAmount, rate: s.usdtRateVnd },
    })
  }

  if (method === 'GET' && pathname === '/api/topups') {
    const user = await requireUser(req)
    const rows = await db.prepare('SELECT * FROM topups WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(user.id)
    return json(res, 200, { ok: true, topups: rows })
  }

  // ---- Webhook xác nhận thanh toán từ cổng / ngân hàng ----
  if (method === 'POST' && pathname === '/api/payments/webhook') {
    const s = await getPaySettings()
    if (!s.webhookSecret) throw new HttpError(503, 'Webhook chưa được cấu hình')
    const sig = String(req.headers['x-payment-signature'] || '')
    const raw = body._raw || ''
    const expected = crypto.createHmac('sha256', s.webhookSecret).update(raw).digest('hex')
    const a = Buffer.from(sig), b = Buffer.from(expected)
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new HttpError(401, 'Chữ ký webhook không hợp lệ')
    const { code: topupCode, txRef, status } = body
    if (!topupCode) throw new HttpError(400, 'Thiếu mã lệnh nạp')
    const topup = await db.prepare('SELECT * FROM topups WHERE code = ?').get(topupCode)
    if (!topup) throw new HttpError(404, 'Không tìm thấy lệnh nạp')
    if (status === 'approved') return json(res, 200, { ok: true, topup: await approveTopup(topup.id, null, txRef || '') })
    if (status === 'rejected') return json(res, 200, { ok: true, topup: await rejectTopup(topup.id, null, 'Từ chối qua webhook') })
    throw new HttpError(400, 'Trạng thái webhook không hợp lệ')
  }

  // ---- Khu vực quản trị ----
  if (method === 'GET' && pathname === '/api/admin/overview') {
    await requireAdmin(req)
    const s = await getPaySettings()
    const stats = await db.prepare(`
      SELECT (SELECT COUNT(*) FROM users WHERE role='player') AS players,
             (SELECT COALESCE(SUM(balance),0) FROM users WHERE role='player') AS outstanding,
             (SELECT COALESCE(SUM(amount),0) FROM topups WHERE status='approved') AS totalTopup,
             (SELECT COUNT(*) FROM topups WHERE status='pending') AS pendingCount
    `).get()
    return json(res, 200, {
      ok: true,
      stats,
      settings: s,
      settingLabels: SETTING_LABELS,
      recentTopups: await db.prepare('SELECT t.*, u.username FROM topups t JOIN users u ON u.id = t.user_id ORDER BY t.id DESC LIMIT 30').all(),
      recentLedger: await db.prepare('SELECT l.*, u.username FROM ledger l JOIN users u ON u.id = l.user_id ORDER BY l.id DESC LIMIT 30').all(),
      users: await db.prepare(`SELECT id, username, role, balance, total_spent, total_topup, play_count, disabled, created_at
                         FROM users ORDER BY id DESC LIMIT 100`).all(),
    })
  }

  if (method === 'POST' && pathname === '/api/admin/topups/approve') {
    const admin = await requireAdmin(req)
    assertCsrf(req, body)
    const id = Number(body.id)
    const topup = await db.prepare('SELECT * FROM topups WHERE id = ?').get(id)
    if (!topup) throw new HttpError(404, 'Không tìm thấy lệnh nạp')
    return json(res, 200, { ok: true, topup: await approveTopup(id, admin.id, String(body.note || '')) })
  }

  if (method === 'POST' && pathname === '/api/admin/topups/reject') {
    const admin = await requireAdmin(req)
    assertCsrf(req, body)
    const id = Number(body.id)
    const topup = await db.prepare('SELECT * FROM topups WHERE id = ?').get(id)
    if (!topup) throw new HttpError(404, 'Không tìm thấy lệnh nạp')
    return json(res, 200, { ok: true, topup: await rejectTopup(id, admin.id, String(body.note || 'Từ chối')) })
  }

  if (method === 'POST' && pathname === '/api/admin/settings') {
    await requireAdmin(req)
    assertCsrf(req, body)
    return json(res, 200, { ok: true, settings: await updateSettings(body.settings || {}) })
  }

  if (method === 'POST' && pathname === '/api/admin/users/adjust') {
    const admin = await requireAdmin(req)
    assertCsrf(req, body)
    const target = await userById(Number(body.userId))
    if (!target) throw new HttpError(404, 'Không tìm thấy người dùng')
    const delta = Number(body.delta)
    if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 10000000) {
      throw new HttpError(400, 'Số điều chỉnh không hợp lệ')
    }
    const note = String(body.note || '').trim().slice(0, 180) || 'Điều chỉnh bởi admin'
    const tx = await db.transaction(async () => {
      await db.prepare('UPDATE users SET balance = MAX(0, balance + ?) WHERE id = ?').run(delta, target.id)
      const after = (await userById(target.id)).balance
      await db.prepare(`INSERT INTO ledger (user_id, delta, balance_after, kind, note, created_at) VALUES (?, ?, ?, 'admin_adjust', ?, ?)`)
        .run(target.id, after - target.balance, after, note, Date.now())
      return after
    })
    return json(res, 200, { ok: true, balance: tx })
  }

  if (method === 'POST' && pathname === '/api/admin/users/toggle') {
    await requireAdmin(req)
    assertCsrf(req, body)
    const target = await userById(Number(body.userId))
    if (!target || target.role === 'admin') throw new HttpError(400, 'Không thể khóa tài khoản quản trị')
    await db.prepare('UPDATE users SET disabled = ? WHERE id = ?').run(target.disabled ? 0 : 1, target.id)
    return json(res, 200, { ok: true, disabled: !!target.disabled ? false : true })
  }

  // ---- Chơi ----
  if (method === 'POST' && pathname === '/api/play/charge') {
    return json(res, 200, { ok: true, ...(await playCharge(req, body)) })
  }

  throw new HttpError(404, 'Không tìm thấy đường dẫn', 'NOT_FOUND')
}

export async function approveTopup(topupId, adminId, txRef = '') {
  const topup = await db.prepare('SELECT * FROM topups WHERE id = ?').get(topupId)
  if (!topup || topup.status !== 'pending') throw new HttpError(409, 'Lệnh nạp không ở trạng thái chờ duyệt')
  const tx = await db.transaction(async () => {
    const res = await db.prepare(`UPDATE topups SET status='approved', reviewed_by=?, reviewed_at=datetime('now'),
                            tx_ref = COALESCE(NULLIF(?, ''), tx_ref) WHERE id = ? AND status='pending'`)
      .run(adminId, txRef, topupId)
    if (!res.changes) throw new HttpError(409, 'Lệnh nạp đã được xử lý')
    await db.prepare('UPDATE users SET balance = balance + ?, total_topup = total_topup + ? WHERE id = ?')
      .run(topup.amount, topup.amount, topup.user_id)
    const after = (await userById(topup.user_id)).balance
    await db.prepare(`INSERT INTO ledger (user_id, delta, balance_after, kind, ref_id, note, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(topup.user_id, topup.amount, after, topup.method === 'vietqr' ? 'topup_vietqr' : 'topup_usdt', topupId, 'Duyệt nạp ' + topup.code, Date.now())
  })
  await tx
  return db.prepare('SELECT * FROM topups WHERE id = ?').get(topupId)
}

export async function rejectTopup(topupId, adminId, note = '') {
  const topup = await db.prepare('SELECT * FROM topups WHERE id = ?').get(topupId)
  if (!topup || topup.status !== 'pending') throw new HttpError(409, 'Lệnh nạp không ở trạng thái chờ duyệt')
  await db.prepare(`UPDATE topups SET status='rejected', reviewed_by=?, reviewed_at=datetime('now'), note=?
              WHERE id = ? AND status='pending'`).run(adminId, note, topupId)
  return db.prepare('SELECT * FROM topups WHERE id = ?').get(topupId)
}
