// Config tập trung cho backend ví Plush Hop.
// Mọi giá trị nhạy cảm đều đọc từ biến môi trường, không hard-code trong mã nguồn.
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(here, '..')

function intEnv(name, fallback, min, max) {
  const raw = Number(process.env[name])
  return Number.isInteger(raw) && raw >= min && raw <= max ? raw : fallback
}

function boolEnv(name, fallback = false) {
  const raw = process.env[name]
  if (raw === undefined || raw === '') return fallback
  return ['1', 'true', 'yes'].includes(raw.toLowerCase())
}

export const config = {
  port: intEnv('PORT', 8787, 1, 65535),
  dbPath: process.env.DB_PATH || path.join(here, 'data', 'plushhop.sqlite'),
  dbUrl: process.env.DB_URL || '',
  pg: (() => {
    const u = process.env.DB_URL
    if (!u || !u.includes('sslmode=')) return process.env.PGSSL === '0' ? false : { rejectUnauthorized: false }
    return !/[?&]sslmode=disable(?:&|$)/.test(u)
  })(),

  // Chỉ định nghĩa phí dịch vụ / mức phạt nạp sai lệch; KHÔNG dùng để ép nạp thêm.
  // Mỗi lượt chơi trừ đúng 1 lượt (PLAY_COST), không tăng dần khi thua.
  currency: 'VND',
  playCost: intEnv('PLAY_COST', 1000, 0, 1000000),
  startingBalance: intEnv('STARTING_BALANCE', 0, 0, 1000000),
  minTopupVnd: intEnv('MIN_TOPUP_VND', 10000, 1000, 10000000),
  maxTopupVnd: intEnv('MAX_TOPUP_VND', 500000, 10000, 50000000),
  maxPendingPerUser: intEnv('MAX_PENDING_PER_USER', 3, 1, 20),

  // Tỷ giá USDT (VND/USDT) do admin cấu hình, chỉ áp dụng cho lệnh nạp đã duyệt.
  usdtRateVnd: intEnv('USDT_RATE_VND', 25000, 1000, 1000000),
  // Địa chỉ nhận USDT (mạng TRC20) do admin set qua biến môi trường.
  usdtAddress: process.env.USDT_ADDRESS || '',
  usdtNetwork: process.env.USDT_NETWORK || 'TRC20',

  // Thông tin tài khoản nhận VietQR do admin cấu hình.
  bankBin: process.env.BANK_BIN || '',
  bankAccount: process.env.BANK_ACCOUNT || '',
  bankAccountName: process.env.BANK_ACCOUNT_NAME || '',

  // Webhook xác nhận giao dịch từ cổng thanh toán / ngân hàng (tùy chọn).
  webhookSecret: process.env.PAYMENT_WEBHOOK_SECRET || '',

  // Tài khoản admin khởi tạo lần đầu (bắt buộc đổi mật khẩu sau khi đăng nhập).
  adminUsername: process.env.ADMIN_USERNAME || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  sessionHours: intEnv('SESSION_HOURS', 24, 1, 24 * 30),
  cookieSecure: boolEnv('COOKIE_SECURE', false),

  // Nguồn gốc được phép gọi API (frontend game). Mặc định cùng origin / localhost.
  allowedOrigins: (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean),

  // Bảo vệ cơ bản chống quét / brute force (có thể đặt sau reverse proxy).
  rateLimitWindowMs: intEnv('RATE_LIMIT_WINDOW_MS', 60000, 1000, 3600000),
  rateLimitMax: intEnv('RATE_LIMIT_MAX', 120, 5, 10000),
}

export const GAME_ORIGIN = process.env.GAME_ORIGIN || ''
