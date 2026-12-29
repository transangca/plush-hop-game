# Cổng thanh toán & quản trị Plush Hop

Backend Node.js (>= 22.5, dùng `node:sqlite` có sẵn, **không cần cài gói ngoài**) cung cấp:
- Tài khoản người chơi, phiên đăng nhập (`HttpOnly` cookie + CSRF token), ví VND.
- Nạp tiền **VietQR** (tạo payload QR chuẩn NAPAS kèm mã lệnh duy nhất) và **USDT** (địa chỉ ví + tỷ giá quy đổi, ghi hash giao dịch).
- **Chặn chơi khi hết số dư**: mỗi lượt `CHƠI` gọi `/api/play/charge` và trừ **chi phí cố định** (`play_cost`), không tăng dần sau thua, không bán "lần cứu" bằng tiền thật. Nút cứu trong game vẫn dùng nút vật phẩm miễn phí như bản gốc.
- Bảng quản trị `/admin/index.html`: duyệt/từ chối lệnh nạp, xem người chơi & ví, điều chỉnh số dư, khóa tài khoản, đổi cấu hình thanh toán, xem nhật ký biến động.

> **Lưu ý pháp lý & vận hành:** nạp tiền thật để chơi game là hoạt động có yếu tố thanh toán/đánh bạc tại Việt Nam. Bạn cần tự bảo đảm giấy phép, tuân thủ quy định pháp luật và chỉ duyệt lệnh nạp khi đã đối chiếu tiền thực về tài khoản. Code này **không** tích hợp tự động xác nhận giao dịch ngân hàng hay on-chain; admin phải đối chiếu thủ công, hoặc tự nối webhook có chữ ký (`/api/payments/webhook`) từ cổng thanh toán hợp pháp.

## Chạy local

```powershell
$env:PORT = '8787'
$env:DB_PATH = '.\server\data\plushhop.sqlite'
$env:ADMIN_USERNAME = 'admin'
$env:ADMIN_PASSWORD = 'doi-mat-khau-manh'
$env:BANK_BIN = '970422'            # BIN ngân hàng nhận VietQR
$env:BANK_ACCOUNT = '0912345678'
$env:BANK_ACCOUNT_NAME = 'TEN CHU TAI KHOAN'
$env:USDT_ADDRESS = 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE'
$env:USDT_NETWORK = 'TRC20'
node server/index.js
```

Mở:
- Game: `http://localhost:8787/` (tích hợp ví tự động vì cùng origin)
- Admin: `http://localhost:8787/admin/index.html`

Các thông số có thể đổi trực tiếp trong tab **Cấu hình** của Admin mà không cần restart.

## Biến môi trường

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `8787` | Cổng lắng nghe |
| `DB_PATH` | `server/data/plushhop.sqlite` | Tệp SQLite |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | `admin` / rỗng | Tạo tài khoản admin lần đầu (bắt buộc đặt mật khẩu mạnh) |
| `BANK_BIN`, `BANK_ACCOUNT`, `BANK_ACCOUNT_NAME` | rỗng | Thông tin nhận VietQR |
| `USDT_ADDRESS`, `USDT_NETWORK` | rỗng / `TRC20` | Địa chỉ nhận USDT |
| `PLAY_COST`, `STARTING_BALANCE` | `1000`, `0` | Phí mỗi lượt / số dư ban đầu |
| `MIN_TOPUP_VND`, `MAX_TOPUP_VND` | `10000`, `500000` | Giới hạn mỗi lệnh nạp |
| `USDT_RATE_VND` | `25000` | Tỷ giá VND / 1 USDT |
| `PAYMENT_WEBHOOK_SECRET` | rỗng | Khóa HMAC cho webhook xác nhận |
| `ALLOWED_ORIGINS`, `GAME_ORIGIN` | rỗng | Origin frontend được phép gọi API (nếu tách riêng tên miền) |
| `COOKIE_SECURE` | `false` | Bật `Secure` trên cookie khi chạy HTTPS |
| `SESSION_HOURS` | `24` | Thời hạn phiên đăng nhập |

## API chính

| Method & path | Mô tả |
|---|---|
| `GET /api/config`, `GET /api/me` | Cấu hình công khai, thông tin tài khoản + CSRF token |
| `POST /api/auth/register`, `/login`, `/logout` | Đăng ký / đăng nhập / đăng xuất |
| `POST /api/topups`, `GET /api/topups` | Tạo lệnh nạp VietQR/USDT, xem lịch sử |
| `POST /api/play/charge` | Kiểm tra số dư & trừ phí lượt chơi cố định |
| `POST /api/payments/webhook` | Webhook có chữ ký `x-payment-signature` (HMAC-SHA256 của raw body) |
| `GET /api/admin/overview` | Tổng quan, lệnh nạp, người chơi, nhật ký, cấu hình |
| `POST /api/admin/topups/approve`, `/reject` | Duyệt / từ chối lệnh nạp |
| `POST /api/admin/users/adjust`, `/toggle` | Điều chỉnh ví, khóa/mở tài khoản |
| `POST /api/admin/settings` | Cập nhật cấu hình thanh toán |

## Test

```powershell
$env:PORT='8799'; $env:DB_PATH="$env:TEMP\plushhop-test.sqlite"; $env:ADMIN_USERNAME='admin'; $env:ADMIN_PASSWORD='AdminPass123!'
node server/index.js          # terminal 1
node server/test-flow.mjs     # terminal 2
```

Bộ test kiểm tra: đăng nhập admin, cấu hình, đăng ký, chặn chơi khi ví rỗng, tạo lệnh VietQR/USDT, phân quyền admin, duyệt lệnh, phí cố định sau nhiều lần thua, CSRF, tổng quan và trang tĩnh.

## Triển khai thực tế

GitHub Pages **chỉ** phục vụ tệp tĩnh (`dist/`) và vẫn là bản chơi công khai không tính phí khi mở trực tiếp. Để bật ví, hãy chạy `node server/index.js` trên máy chủ có HTTPS (VPS, Render, Fly.io, Cloud Run...), dùng reverse proxy (Nginx/Caddy) và đặt `COOKIE_SECURE=1`, `ALLOWED_ORIGINS` trỏ về tên miền game nếu tách riêng. Không commit tệp `server/data/*.sqlite` hay mật khẩu admin lên GitHub.
