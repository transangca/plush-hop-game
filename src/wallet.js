;(() => {
'use strict'
const override = window.PLUSH_HOP_API || new URLSearchParams(location.search).get('backend') || ''
const API = override ? override.replace(/\/+$/, '') : ''
const $ = id => document.getElementById(id)
let enabled = false, user = null, config = null, csrf = ''
let tab = 'topup', authMode = 'login', topupMethod = 'vietqr', orders = []

function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]) }
function money(n) { return Number(n || 0).toLocaleString('vi-VN') + ' VND' }

async function api(path, body) {
  const opt = { credentials: 'include', headers: {} }
  if (body !== undefined) {
    opt.method = 'POST'
    opt.headers['content-type'] = 'application/json'
    if (csrf) opt.headers['x-csrf-token'] = csrf
    opt.body = JSON.stringify(body)
  }
  const r = await fetch(API + path, opt)
  let data = {}
  try { data = await r.json() } catch {}
  if (!r.ok || data.ok === false) {
    const err = new Error(data.error || 'HTTP ' + r.status)
    err.status = r.status
    err.code = data.code
    throw err
  }
  return data
}

function renderButton() {
  const btn = $('walletBtn'), label = $('walletBalance')
  if (!btn || !label) return
  if (!enabled) { label.textContent = 'Offline'; btn.title = btn.ariaLabel = 'Chưa kết nối máy chủ ví' }
  else if (!user) { label.textContent = 'Đăng nhập'; btn.title = btn.ariaLabel = 'Đăng nhập / nạp tiền' }
  else { label.textContent = money(user.balance); btn.title = btn.ariaLabel = 'Ví: ' + money(user.balance) + ' · Nhấn để nạp tiền' }
}

async function init() {
  try {
    const r = await fetch(API + '/api/me', { credentials: 'include' })
    if (r.ok && (r.headers.get('content-type') || '').includes('application/json')) {
      const data = await r.json()
      if (data.ok) {
        enabled = true
        user = data.user
        config = data.config
        csrf = data.csrfToken || ''
      }
    }
  } catch {}
  renderButton()
  if (!enabled) $('walletNotice').textContent = 'Đang mở bản tĩnh (GitHub Pages): chưa kết nối backend ví.'
  return { enabled, user, config }
}

function open(initialTab, message) {
  if (initialTab) tab = initialTab
  if (message) $('walletNotice').textContent = message
  if (!$('walletDialog').open) $('walletDialog').showModal()
  render()
}
function close() { $('walletDialog').close() }

async function beforePlay() {
  if (!enabled) return true
  if (!user) { open('login', 'Cần đăng nhập và có số dư để bắt đầu lượt chơi.'); return false }
  try {
    const res = await api('/api/play/charge', {})
    user.balance = res.balance
    if (res.cost) user.totalSpent = (user.totalSpent || 0) + res.cost
    user.playCount = (user.playCount || 0) + 1
    renderButton()
    return true
  } catch (err) {
    open('topup', err.message + ' · Nạp tiền để tiếp tục.')
    return false
  }
}

function render() {
  const body = $('walletBody')
  if (!enabled) {
    body.innerHTML = '<h2>Ví &amp; nạp tiền</h2><p>Không kết nối được máy chủ thanh toán. Chạy <code>node server/index.js</code> và mở <code>http://localhost:8787</code>.</p><p class="small">Bản GitHub Pages vẫn chơi bình thường ở chế độ không tính phí.</p><button type="button" class="patch secondary" data-act="retry">Thử kết nối lại</button>'
    return
  }
  if (!user) {
    body.innerHTML = '<h2>' + (authMode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản') + '</h2>' +
      '<p class="small">Cần tài khoản và số dư để chơi. Phí mỗi lượt: <b>' + money(config.playCost) + '</b> (cố định, không tăng khi thua).</p>' +
      '<form id="walletAuthForm">' +
      '<label>Tên đăng nhập <input name="username" autocomplete="username" required minlength="3" maxlength="32" pattern="[A-Za-z0-9._-]+"></label>' +
      '<label>Mật khẩu <input name="password" type="password" autocomplete="' + (authMode === 'login' ? 'current-password' : 'new-password') + '" required minlength="6"></label>' +
      '<div class="row"><button type="submit" class="patch primary">' + (authMode === 'login' ? 'Đăng nhập' : 'Đăng ký') + '</button>' +
      '<button type="button" class="patch secondary" data-act="switch-auth">' + (authMode === 'login' ? 'Chưa có tài khoản? Đăng ký' : 'Đã có tài khoản? Đăng nhập') + '</button></div></form>'
    $('walletAuthForm').onsubmit = async e => {
      e.preventDefault()
      try {
        const form = Object.fromEntries(new FormData(e.target))
        const res = await api(authMode === 'login' ? '/api/auth/login' : '/api/auth/register', form)
        user = res.user
        csrf = res.csrfToken
        $('walletNotice').textContent = authMode === 'register' ? 'Đăng ký thành công. Nạp tiền để bắt đầu chơi.' : 'Đăng nhập thành công.'
        tab = 'topup'
        renderButton()
        render()
      } catch (err) { $('walletNotice').textContent = err.message }
    }
    return
  }
  const tabs = [['topup', 'Nạp tiền'], ['history', 'Lịch sử'], ['account', 'Tài khoản']]
  body.innerHTML = '<h2>Ví của ' + esc(user.username) + '</h2>' +
    '<div class="balance">' + money(user.balance) + ' <span>· đã nạp ' + money(user.totalTopup) + ' · đã chơi ' + money(user.totalSpent) + '</span></div>' +
    '<div class="tabs">' + tabs.map(([k, label]) => '<button type="button" class="patch ' + (tab === k ? 'active' : '') + '" data-act="tab" data-tab="' + k + '">' + label + '</button>').join('') + '</div>' +
    (tab === 'topup' ? topupHtml() : tab === 'history' ? historyHtml() : accountHtml())
  if (tab === 'topup') bindTopup()
}

function topupHtml() {
  return '<div class="methods">' +
    '<button type="button" class="patch ' + (topupMethod === 'vietqr' ? 'active' : '') + '" data-act="method" data-method="vietqr">VietQR</button>' +
    '<button type="button" class="patch ' + (topupMethod === 'usdt' ? 'active' : '') + '" data-act="method" data-method="usdt">USDT</button></div>' +
    '<p class="small">' + (topupMethod === 'vietqr' ? 'Chuyển khoản qua mã QR VietQR đến tài khoản ngân hàng đã cấu hình, ghi đúng mã lệnh nạp.' : 'Chuyển USDT mạng ' + esc(config.usdtNetwork || 'TRC20') + ' đến địa chỉ ví bên dưới, sau đó gửi hash giao dịch để admin đối chiếu.') + '</p>' +
    '<form id="topupForm">' +
    '<label>Số tiền nạp (VND)<input name="amount" type="number" min="' + config.minTopupVnd + '" max="' + config.maxTopupVnd + '" step="1000" value="' + config.minTopupVnd + '" required></label>' +
    '<div id="topupHint" class="small"></div>' +
    '<label>Mã giao dịch / hash (tùy chọn, giúp duyệt nhanh hơn)<input name="txRef" type="text" maxlength="120" placeholder="Mã GD ngân hàng hoặc tx hash"></label>' +
    '<button type="submit" class="patch primary">Tạo lệnh nạp</button></form><div id="payBox" hidden></div>'
}

function historyHtml() {
  if (!orders.length) return '<p class="small">Chưa có lệnh nạp nào.</p>'
  return '<table><tbody>' + orders.map(o => '<tr><td><b>' + esc(o.code) + '</b><br><small>' + o.created_at + '</small></td><td>' + (o.method === 'vietqr' ? 'VietQR' : 'USDT') + ' · ' + money(o.amount) + '</td><td>' + (o.status === 'pending' ? '⏳ Chờ duyệt' : o.status === 'approved' ? '✅ Đã cộng ví' : '❌ Từ chối') + '</td></tr>').join('') + '</tbody></table>'
}

function accountHtml() {
  return '<p class="small">Phí mỗi lượt chơi: <b>' + money(config.playCost) + '</b> — cố định, không tăng dần khi thua.' + (config.dailyLossCapVnd ? ' Giới hạn tự nguyện mỗi ngày: <b>' + money(config.dailyLossCapVnd) + '</b>.' : '') + '</p>' +
    '<p class="small">Chơi có trách nhiệm: chỉ nạp số tiền bạn sẵn sàng mất. Không có cơ chế vay, nạp bắt buộc hay cứu thú bông bằng tiền thật.</p>' +
    '<button type="button" class="patch secondary" data-act="logout">Đăng xuất</button>'
}

function bindTopup() {
  const form = $('topupForm'), hint = $('topupHint'), input = form.querySelector('[name=amount]')
  const update = () => {
    const amount = Number(input.value) || 0
    hint.textContent = topupMethod === 'usdt'
      ? '≈ ' + (amount / (config.usdtRateVnd || 1)).toFixed(2) + ' USDT (tỷ giá ' + money(config.usdtRateVnd) + ' / USDT)'
      : 'Tối thiểu ' + money(config.minTopupVnd) + ' · tối đa ' + money(config.maxTopupVnd) + ' mỗi lệnh'
  }
  input.oninput = update
  update()
  form.onsubmit = async e => {
    e.preventDefault()
    const body = Object.fromEntries(new FormData(form))
    body.method = topupMethod
    body.amount = Number(body.amount)
    try {
      const res = await api('/api/topups', body)
      orders = (await api('/api/topups')).topups || []
      const box = $('payBox')
      box.hidden = false
      if (topupMethod === 'vietqr') {
        const qr = 'https://api.vietqr.io/image/' + encodeURIComponent(config.bankBin) + '-' + encodeURIComponent(config.bankAccount) + '-compact2.png?amount=' + res.topup.amount + '&addInfo=' + encodeURIComponent(res.topup.code) + '&accountName=' + encodeURIComponent(config.bankAccountName || '')
        box.innerHTML = '<div class="pay"><img src="' + qr + '" alt="Mã QR VietQR"><div><b>Mã lệnh: ' + esc(res.topup.code) + '</b><br>Ngân hàng: ' + esc(config.bankBin) + ' · TK: <b>' + esc(config.bankAccount) + '</b><br>Chủ TK: ' + esc(config.bankAccountName) + '<br>Số tiền: <b>' + money(res.topup.amount) + '</b><br>Nội dung chuyển khoản: <b>' + esc(res.topup.code) + '</b><br><small class="small">Sau khi chuyển khoản, chờ admin đối chiếu và duyệt.</small></div></div>'
      } else {
        box.innerHTML = '<div class="pay"><div><b>Mã lệnh: ' + esc(res.topup.code) + '</b><br>Mạng: <b>' + esc(config.usdtNetwork) + '</b><br>Địa chỉ nhận: <code class="addr">' + esc(config.usdtAddress) + '</code> <button type="button" class="patch secondary" data-act="copy" data-val="' + esc(config.usdtAddress) + '">Sao chép địa chỉ</button><br>Số lượng: <b>' + res.payTo.amount + ' USDT</b> ≈ ' + money(res.topup.amount) + '<br>Gửi hash giao dịch trong lệnh nạp để admin đối chiếu.</div></div>'
      }
      $('walletNotice').textContent = 'Đã tạo lệnh nạp. Tiền sẽ được cộng sau khi admin xác nhận.'
    } catch (err) { $('walletNotice').textContent = err.message }
  }
}

async function refreshOrders() {
  if (user) { try { orders = (await api('/api/topups')).topups || [] } catch {} }
}

// Đăng ký listener một lần trên document (không phụ thuộc vào thời điểm tải script).
document.addEventListener('click', async e => {
  const btn = e.target.closest && e.target.closest('[data-act]')
  if (!btn || !$('walletDialog').contains(btn)) return
  const act = btn.getAttribute('data-act')
  if (act === 'retry') { await init(); render() }
  else if (act === 'switch-auth') { authMode = authMode === 'login' ? 'register' : 'login'; $('walletNotice').textContent = ''; render() }
  else if (act === 'tab') { tab = btn.getAttribute('data-tab'); await refreshOrders(); render() }
  else if (act === 'method') { topupMethod = btn.getAttribute('data-method'); render() }
  else if (act === 'copy') { try { await navigator.clipboard.writeText(btn.getAttribute('data-val')); $('walletNotice').textContent = 'Đã sao chép.' } catch {} }
  else if (act === 'logout') {
    try { await api('/api/auth/logout', {}) } catch {}
    user = null; csrf = ''; orders = []; tab = 'topup'; renderButton(); $('walletNotice').textContent = 'Đã đăng xuất.'; render()
  }
})
$('walletDialog').addEventListener('close', () => { $('walletNotice').textContent = '' })

window.PlushHopWallet = { init, open, close, beforePlay, get enabled() { return enabled }, get user() { return user }, get config() { return config } }
})()
