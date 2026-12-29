const BASE = 'http://127.0.0.1:8799'

async function req(path, method = 'GET', body = null, cookie = '', headers = {}) {
  const h = { 'x-forwarded-for': '127.0.0.1', ...headers }
  if (cookie) h.cookie = cookie
  if (body !== null) h['content-type'] = 'application/json'
  const r = await fetch(BASE + path, {
    method, headers: h,
    body: body !== null ? JSON.stringify(body) : undefined,
  })
  const text = await r.text()
  let json = null
  try { json = JSON.parse(text) } catch {}
  const setCookie = r.headers.get('set-cookie') || ''
  return { status: r.status, json, setCookie, text }
}

function sid(res) {
  const m = res.setCookie.match(/plushhop_sid=[^;]+/)
  if (!m) throw new Error('No session cookie: ' + res.text)
  return m[0]
}
function ok(res, label) {
  if (!res.json?.ok) throw new Error(label + ' failed: ' + res.status + ' ' + res.text)
}

let r = await req('/api/auth/login', 'POST', { username: 'admin', password: process.env.ADMIN_PASSWORD || 'AdminPass123!' })
ok(r, '1 admin login')
const adminCookie = sid(r), csrfAdmin = r.json.csrfToken
console.log('1. ADMIN LOGIN OK')

r = await req('/api/admin/settings', 'POST', {
  settings: {
    bank_bin: '970422', bank_account: '0912345678', bank_account_name: 'TRAN ANH THANG',
    usdt_address: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE', usdt_network: 'TRC20',
    play_cost: '1000', min_topup_vnd: '10000', max_topup_vnd: '500000', usdt_rate_vnd: '25000'
  }
}, adminCookie, { 'x-csrf-token': csrfAdmin })
ok(r, '2 settings')
console.log('2. SETTINGS OK')

const PLAYER = 'player' + Date.now().toString(36)
r = await req('/api/auth/register', 'POST', { username: PLAYER, password: 'Pass1234!' })
ok(r, '3 register')
const playerCookie = sid(r), csrfPlayer = r.json.csrfToken
console.log('3. REGISTER OK balance=' + r.json.user.balance)

r = await req('/api/play/charge', 'POST', {}, playerCookie, { 'x-csrf-token': csrfPlayer })
if (r.status !== 402 || r.json.code !== 'INSUFFICIENT_FUNDS') throw new Error('4 failed: ' + r.text)
console.log('4. GATE BLOCKS EMPTY WALLET OK')

r = await req('/api/topups', 'POST', { method: 'vietqr', amount: 50000 }, playerCookie, { 'x-csrf-token': csrfPlayer })
ok(r, '5 vietqr')
if (!r.json.vietQrPayload.startsWith('000201')) throw new Error('Missing VietQR payload')
console.log('5. VIETQR TOPUP OK code=' + r.json.topup.code + ' qrLen=' + r.json.vietQrPayload.length)
const vietqrId = r.json.topup.id

r = await req('/api/topups', 'POST', { method: 'usdt', amount: 250000, txRef: '0xabc123' }, playerCookie, { 'x-csrf-token': csrfPlayer })
ok(r, '6 usdt')
if (r.json.topup.usdtAmount !== 10) throw new Error('Wrong USDT amount')
console.log('6. USDT TOPUP OK usdt=' + r.json.payTo.amount)

r = await req('/api/admin/topups/approve', 'POST', { id: vietqrId }, playerCookie, { 'x-csrf-token': csrfPlayer })
if (r.status !== 403) throw new Error('7 failed: ' + r.status)
console.log('7. ADMIN ROLE GUARD OK')

r = await req('/api/admin/topups/approve', 'POST', { id: vietqrId }, adminCookie, { 'x-csrf-token': csrfAdmin })
ok(r, '8 approve')
console.log('8. APPROVE VIETQR OK')

r = await req('/api/me', 'GET', null, playerCookie)
if (r.json.user.balance !== 50000) throw new Error('9 balance mismatch: ' + r.json.user.balance)
for (let i = 0; i < 3; i++) {
  const p = await req('/api/play/charge', 'POST', {}, playerCookie, { 'x-csrf-token': csrfPlayer })
  ok(p, '9 play')
  if (p.json.cost !== 1000) throw new Error('9 cost escalated: ' + p.json.cost)
}
r = await req('/api/me', 'GET', null, playerCookie)
if (r.json.user.balance !== 47000) throw new Error('9 final balance: ' + r.json.user.balance)
console.log('9. FIXED PLAY COST OK balance=' + r.json.user.balance)

r = await req('/api/play/charge', 'POST', {}, playerCookie)
if (r.status !== 403) throw new Error('10 failed: ' + r.status)
console.log('10. CSRF GUARD OK')

r = await req('/api/admin/overview', 'GET', null, adminCookie)
ok(r, '11 overview')
console.log('11. ADMIN OVERVIEW OK players=' + r.json.stats.players + ' pending=' + r.json.stats.pendingCount + ' totalTopup=' + r.json.stats.totalTopup)

const gText = await (await fetch(BASE + '/')).text()
const aText = await (await fetch(BASE + '/admin')).text()
if (!gText.includes('wallet.js') || !aText.includes('Plush Hop')) {
  throw new Error('12 static broken: game=' + gText.slice(0, 80) + ' admin=' + aText.slice(0, 80))
}
const adminApp = await (await fetch(BASE + '/admin/index.html')).text()
if (!adminApp.includes('Đăng nhập quản trị')) throw new Error('12 admin app broken')
console.log('12. STATIC GAME + ADMIN UI OK')
