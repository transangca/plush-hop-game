import { db } from './db.js'

export function publicConfig(s) {
  return {
    playCost: s.playCost,
    startingBalance: s.startingBalance,
    minTopupVnd: s.minTopupVnd,
    maxTopupVnd: s.maxTopupVnd,
    usdtRateVnd: s.usdtRateVnd,
    usdtAddress: s.usdtAddress,
    usdtNetwork: s.usdtNetwork,
    bankBin: s.bankBin,
    bankAccount: s.bankAccount,
    bankAccountName: s.bankAccountName,
    gateEnabled: s.gateEnabled,
    dailyLossCapVnd: s.dailyLossCapVnd,
  }
}

export function buildVietQrPayload({ bankBin, bankAccount, bankAccountName, amount, code }) {
  if (!bankBin || !bankAccount || !bankAccountName) return ''
  // Chuẩn VietQR (NAPAS): 000201 ... 62模板01 mã giao dịch ... 6304 CRC16-CCITT
  const safe = str => str.normalize('NFC').replace(/[^a-zA-Z0-9 ._-]/g, ' ')
  const fields = [
    '000201',
    '010212',
    `26${pad2(('0010A000000727' + '01' + pad2(bankBin) + bankBin + '02' + pad2(bankAccount) + bankAccount).length)}0010A0000007270102${pad2(bankBin)}${bankBin}0208${pad2(bankAccount)}${bankAccount}`,
    `27${pad2(('0115' + '00' + pad2(' VietQR')).length)}01150012${'00' + pad2(' VietQR')}`,
    '52040400',
    '5303704',
    `54${pad2(String(amount))}${amount}`,
    '5802VN',
    `59${pad2(safe(bankAccountName).length)}${safe(bankAccountName)}`,
    '6008HANOI',
    `62${pad2(('05' + pad2(code) + code).length)}05${pad2(code)}${code}`,
    '6304',
  ]
  const payload = fields.join('')
  return payload + crc16(payload)
}

function pad2(n) { return String(n).padStart(2, '0') }

function crc16(str) {
  let crc = 0xFFFF
  for (const byte of Buffer.from(str, 'utf8')) {
    crc ^= byte << 8
    for (let i = 0; i < 8; i++) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}
