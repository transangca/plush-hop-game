import { db, getSetting, setSetting } from './db.js'
import { config } from './config.js'

// Cấu hình thanh toán động: admin có thể cập nhật mà không cần sửa code / restart.
const DEFAULTS = {
  play_cost: String(config.playCost),
  starting_balance: String(config.startingBalance),
  min_topup_vnd: String(config.minTopupVnd),
  max_topup_vnd: String(config.maxTopupVnd),
  max_pending: String(config.maxPendingPerUser),
  usdt_rate_vnd: String(config.usdtRateVnd),
  usdt_address: config.usdtAddress,
  usdt_network: config.usdtNetwork,
  bank_bin: config.bankBin,
  bank_account: config.bankAccount,
  bank_account_name: config.bankAccountName,
  webhook_secret: config.webhookSecret,
  gate_enabled: '1',
  daily_loss_cap_vnd: '0', // 0 = không giới hạn tự nguyện
}

export function initSettings() {
  for (const [key, value] of Object.entries(DEFAULTS)) {
    if (getSetting(key, null) === null) setSetting(key, value)
  }
}

export function getPaySettings() {
  return {
    playCost: Math.max(0, Number(getSetting('play_cost')) || 0),
    startingBalance: Math.max(0, Number(getSetting('starting_balance')) || 0),
    minTopupVnd: Math.max(1000, Number(getSetting('min_topup_vnd')) || 10000),
    maxTopupVnd: Math.max(10000, Number(getSetting('max_topup_vnd')) || 500000),
    maxPending: Math.max(1, Number(getSetting('max_pending')) || 3),
    usdtRateVnd: Math.max(1000, Number(getSetting('usdt_rate_vnd')) || 25000),
    usdtAddress: getSetting('usdt_address'),
    usdtNetwork: getSetting('usdt_network', 'TRC20'),
    bankBin: getSetting('bank_bin'),
    bankAccount: getSetting('bank_account'),
    bankAccountName: getSetting('bank_account_name'),
    webhookSecret: getSetting('webhook_secret'),
    gateEnabled: getSetting('gate_enabled', '1') === '1',
    dailyLossCapVnd: Math.max(0, Number(getSetting('daily_loss_cap_vnd')) || 0),
  }
}

export const SETTING_LABELS = {
  play_cost: 'Chi phí mỗi lượt chơi (VND)',
  starting_balance: 'Số dư khởi tạo cho tài khoản mới (VND)',
  min_topup_vnd: 'Nạp tối thiểu (VND)',
  max_topup_vnd: 'Nạp tối đa mỗi lệnh (VND)',
  max_pending: 'Số lệnh nạp chờ duyệt tối đa / người',
  usdt_rate_vnd: 'Tỷ giá USDT (VND / 1 USDT)',
  usdt_address: 'Địa chỉ ví nhận USDT',
  usdt_network: 'Mạng USDT (TRC20 / ERC20 / BEP20)',
  bank_bin: 'Mã BIN ngân hàng nhận VietQR',
  bank_account: 'Số tài khoản nhận VietQR',
  bank_account_name: 'Tên chủ tài khoản VietQR',
  webhook_secret: 'Khóa bí mật webhook xác nhận giao dịch',
  gate_enabled: 'Bắt buộc có xu mới được chơi (1/0)',
  daily_loss_cap_vnd: 'Giới hạn tự nguyện / ngày (VND, 0 = tắt)',
}

export function updateSettings(patch) {
  const allowed = new Set(Object.keys(SETTING_LABELS))
  const tx = db.transaction(entries => {
    for (const [key, value] of entries) {
      if (!allowed.has(key)) continue
      setSetting(key, String(value ?? '').trim())
    }
  })
  tx(Object.entries(patch))
  return getPaySettings()
}
