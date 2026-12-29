;(() => {
'use strict'
const $ = id => document.getElementById(id)
let csrf = ''
let overview = null

async function api(path, body) {
  const opt = { credentials: 'same-origin', headers: {} }
  if (body !== undefined) {
    opt.method = 'POST'
    opt.headers['content-type'] = 'application/json'
    if (csrf) opt.headers['x-csrf-token'] = csrf
    opt.body = JSON.stringify(body)
  }
  const r = await fetch(path, opt)
  const data = await r.json().catch(() => ({}))
  if (!r.ok || !data.ok) throw new Error(data.error || `HTTP ${r.status}`)
  return data
}

const money = n => Number(n || 0).toLocaleString('vi-VN') + ' VND'
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const when = s => esc(s || '')

function showLogin(msg = '') {
  $('loginBox').hidden = false
  $('dashboard').hidden = true
  $('who').textContent = ''
  $('loginMsg').textContent = msg
}

function showDashboard(data) {
  csrf = data.csrfToken || csrf
  overview = data.overview
  $('loginBox').hidden = true
  $('dashboard').hidden = false
  $('who').textContent = `Xin chào, ${data.user.username} · ${data.user.role === 'admin' ? 'Quản trị viên' : ''}`
  render()
}

function render() {
  if (!overview) return
  const { stats, users, settings, settingLabels } = overview
  const recentTopups = overview.recentTopups || []
  const recentLedger = overview.recentLedger || []
  const usersList = users || []
  $('stats').innerHTML = [
    ['Người chơi', stats.players],
    ['Số dư đang giữ', money(stats.outstanding)],
    ['Tổng đã nạp', money(stats.totalTopup)],
    ['Lệnh chờ duyệt', stats.pendingCount],
  ].map(([label, value]) => `<div class="stat"><small>${label}</small><b>${esc(value)}</b></div>`).join('')

  $('topups').innerHTML = recentTopups.length ? `<table><thead><tr>
    <th>ID / Mã</th><th>Người chơi</th><th>Kênh</th><th>Số tiền</th><th>Mã giao dịch</th><th>Trạng thái</th><th>Thao tác</th>
    </tr></thead><tbody>${recentTopups.map(t => `<tr>
      <td data-label="Mã">#${t.id} <span class="mono">${esc(t.code)}</span><br><small class="muted">${when(t.created_at)}</small></td>
      <td data-label="Người chơi">${esc(t.username)}</td>
      <td data-label="Kênh">${t.method === 'vietqr' ? 'VietQR' : 'USDT ' + esc(settings.usdtNetwork)}</td>
      <td data-label="Số tiền"><b>${money(t.amount)}</b>${t.usdt_amount ? `<br><small>${t.usdt_amount} USDT</small>` : ''}</td>
      <td data-label="Mã GD" class="mono">${esc(t.tx_ref || '—')}</td>
      <td data-label="Trạng thái"><span class="badge ${t.status}">${t.status === 'pending' ? 'Chờ duyệt' : t.status === 'approved' ? 'Đã duyệt' : 'Từ chối'}</span></td>
      <td data-label="Thao tác">${t.status === 'pending'
        ? `<div class="row-actions"><button class="btn ok" data-approve="${t.id}">Duyệt</button><button class="btn" data-reject="${t.id}">Từ chối</button></div>`
        : `<small class="muted">${when(t.reviewed_at)}</small>`}</td>
    </tr>`).join('')}</tbody></table>` : '<p class="muted">Chưa có lệnh nạp nào.</p>'

  $('users').innerHTML = `<table><thead><tr><th>ID</th><th>Tài khoản</th><th>Số dư</th><th>Đã nạp</th><th>Đã chơi</th><th>Trạng thái</th><th>Điều chỉnh ví</th></tr></thead><tbody>${
    usersList.map(u => `<tr>
      <td data-label="ID">${u.id}</td>
      <td data-label="Tài khoản">${esc(u.username)} ${u.role === 'admin' ? '<span class="badge approved">Admin</span>' : ''}</td>
      <td data-label="Số dư"><b>${money(u.balance)}</b></td>
      <td data-label="Đã nạp">${money(u.total_topup)}</td>
      <td data-label="Đã chơi">${u.play_count} lượt · ${money(u.total_spent)}</td>
      <td data-label="Trạng thái">${u.disabled ? '<span class="badge rejected">Đã khóa</span>' : '<span class="badge approved">Hoạt động</span>'}</td>
      <td data-label="Điều chỉnh">${u.role === 'admin' ? '—' : `<div class="row-actions">
        <input type="number" data-adjust="${u.id}" placeholder="±VND" style="width:105px;margin:0">
        <button class="btn" data-apply="${u.id}">Áp dụng</button>
        <button class="btn ghost" data-toggle="${u.id}">${u.disabled ? 'Mở khóa' : 'Khóa'}</button>
      </div>`}</td>
    </tr>`).join('')}</tbody></table>`

  $('settings').innerHTML = Object.entries(settingLabels).map(([key, label]) => {
    const value = settings[key]
    const passwordish = key.includes('secret') || key.includes('password')
    return `<label>${esc(label)} <small class="mono">(${key})</small>
      <input data-setting="${key}" type="${passwordish ? 'password' : 'text'}" value="${esc(value)}"></label>`
  }).join('')

  $('ledger').innerHTML = `<table><thead><tr><th>ID</th><th>Thời gian</th><th>Người chơi</th><th>Loại</th><th>Biến động</th><th>Số dư sau</th><th>Ghi chú</th></tr></thead><tbody>${
    recentLedger.map(l => `<tr>
      <td data-label="ID">${l.id}</td><td data-label="Thời gian">${when(l.created_at)}</td>
      <td data-label="Người chơi">${esc(l.username)}</td><td data-label="Loại">${esc(l.kind)}</td>
      <td data-label="Biến động" style="color:${l.delta >= 0 ? '#0b6b52' : '#a82e1b'}"><b>${l.delta >= 0 ? '+' : ''}${money(l.delta)}</b></td>
      <td data-label="Số dư sau">${money(l.balance_after)}</td>
      <td data-label="Ghi chú">${esc(l.note || '')}</td>
    </tr>`).join('')}</tbody></table>`
}

async function refresh() {
  const data = await api('/api/admin/overview')
  csrf = data.csrfToken || csrf
  overview = data
  render()
}

$('loginForm').onsubmit = async e => {
  e.preventDefault()
  try {
    const data = await api('/api/auth/login', Object.fromEntries(new FormData(e.target)))
    csrf = data.csrfToken
    showDashboard({ user: data.user, csrfToken: csrf, overview: null })
    await refresh()
  } catch (err) { $('loginMsg').textContent = err.message }
}

$('logout').onclick = async () => {
  await api('/api/auth/logout', {})
  csrf = ''
  showLogin('')
}

document.querySelectorAll('.tabs button[data-tab]').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.tabs button[data-tab]').forEach(b => b.classList.toggle('active', b === btn))
    document.querySelectorAll('[id^="tab-"]').forEach(s => { s.hidden = s.id !== 'tab-' + btn.dataset.tab })
  }
})

document.addEventListener('click', async e => {
  const t = e.target
  try {
    if (t.dataset.approve) { await api('/api/admin/topups/approve', { id: Number(t.dataset.approve) }); await refresh() }
    else if (t.dataset.reject) { await api('/api/admin/topups/reject', { id: Number(t.dataset.reject), note: 'Đối chiếu không khớp' }); await refresh() }
    else if (t.dataset.apply) {
      const id = Number(t.dataset.apply)
      const input = document.querySelector(`[data-adjust="${id}"]`)
      const delta = Number(input.value)
      if (!delta) return
      await api('/api/admin/users/adjust', { userId: id, delta, note: 'Admin điều chỉnh' })
      await refresh()
    }
    else if (t.dataset.toggle) { await api('/api/admin/users/toggle', { userId: Number(t.dataset.toggle) }); await refresh() }
  } catch (err) { alert(err.message) }
})

$('saveSettings').onclick = async () => {
  const settings = {}
  document.querySelectorAll('[data-setting]').forEach(input => { settings[input.dataset.setting] = input.value })
  try {
    await api('/api/admin/settings', { settings })
    $('settingsMsg').textContent = 'Đã lưu cấu hình.'
    await refresh()
  } catch (err) { $('settingsMsg').textContent = err.message }
}

async function boot() {
  try {
    const me = await api('/api/me')
    if (me.user?.role === 'admin') {
      csrf = me.csrfToken
      await refresh()
    } else showLogin(me.user ? 'Tài khoản này không có quyền quản trị.' : '')
  } catch (err) { showLogin(err.message) }
}
boot()
})()
