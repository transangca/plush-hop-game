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

export async function initSettings() {
  for (const [key, value] of Object.entries(DEFAULTS)) {
    if (await getSetting(key, null) === null) await setSetting(key, value)
  }
}

export async function getPaySettings() {
  const val = async key => getSetting(key)
  return {
    playCost: Math.max(0, Number(await val('play_cost')) || 0),
    startingBalance: Math.max(0, Number(await val('starting_balance')) || 0),
    minTopupVnd: Math.max(1000, Number(await val('min_topup_vnd')) || 10000),
    maxTopupVnd: Math.max(10000, Number(await val('max_topup_vnd')) || 500000),
    maxPending: Math.max(1, Number(await val('max_pending')) || 3),
    usdtRateVnd: Math.max(1000, Number(await val('usdt_rate_vnd')) || 25000),
    usdtAddress: await val('usdt_address'),
    usdtNetwork: await getSetting('usdt_network', 'TRC20'),
    bankBin: await val('bank_bin'),
    bankAccount: await val('bank_account'),
    bankAccountName: await val('bank_account_name'),
    webhookSecret: await val('webhook_secret'),
    gateEnabled: await getSetting('gate_enabled', '1') === '1',
    dailyLossCapVnd: Math.max(0, Number(await val('daily_loss_cap_vnd')) || 0),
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

export async function updateSettings(patch) {
  const allowed = new Set(Object.keys(SETTING_LABELS))
  const entries = Object.entries(patch).filter(([key]) => allowed.has(key)).map(([key, value]) => [key, String(value ?? '').trim()])
  await db.transaction(async () => {
    for (const [key, value] of entries) {
      await setSetting(key, value)
    }
  })
  return getPaySettings()
}
