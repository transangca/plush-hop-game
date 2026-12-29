# Deploy backend miễn phí (Render + Neon Free)

Mục tiêu: có **backend thanh toán + web quản trị `/admin`** chạy công khai, **$0**, không hết hạn, dữ liệu không mất khi restart.

## Kiến trúc
- **Render Free Web Service** (`plush-hop-backend`): chạy `node server/index.js`, tự restart, HTTPS miễn phí, **không hết hạn** (ngủ sau 15 phút không có traffic, tự thức ~1 phút khi có request).
- **Neon Free PostgreSQL** (1 GB, **vĩnh viễn, không cần thẻ**): lưu user, ví, lệnh nạp, nhật ký. Render Free có ổ đĩa tạm nên không lưu SQLite được; dùng `DB_URL` trỏ sang Neon.
- **GitHub Pages** vẫn là web game công khai; khi có backend Render, game gọi API qua `backend-config.js`.

## Các bước

### 1. Tạo database Neon (miễn phí vĩnh viễn)
1. Đăng ký https://neon.tech (GitHub login).
2. Create project → tên `plush-hop`, region **Singapore (ap-southeast-1)** để gần Render.
3. Vào **Connection details** → copy **Connection string** (dạng `postgresql://...@...neon.tech/neondb?sslmode=require`).

### 2. Import Blueprint lên Render
1. Đăng ký https://render.com (GitHub login).
2. Dashboard → **New +** → **Blueprint** → chọn repo `transangca/plush-hop-game` → branch `main`.
3. Render đọc `render.yaml` và hỏi các biến `sync: false`. Điền:
   - `DB_URL`: connection string Neon ở bước 1
   - `ADMIN_PASSWORD`: mật khẩu quản trị mạnh (tự đặt, ví dụ `PlushHop@2026!`)
   - `BANK_BIN`, `BANK_ACCOUNT`, `BANK_ACCOUNT_NAME`: thông tin nhận VietQR (có thể để trống rồi set trong `/admin` sau)
   - `USDT_ADDRESS`: địa chỉ nhận USDT TRC20 (có thể để trống rồi set trong `/admin` sau)
4. Bấm **Apply** → đợi build xanh (~2 phút).
5. Lấy URL công khai: `https://plush-hop-backend.onrender.com`
   - Web quản trị: `https://plush-hop-backend.onrender.com/admin`
   - Game có ví: `https://transangca.github.io/plush-hop-game/?backend=https://plush-hop-backend.onrender.com`

### 3. (Tùy chọn) Gắn mặc định backend cho GitHub Pages
Sửa `dist/backend-config.js`:
```js
window.PLUSH_HOP_API = window.PLUSH_HOP_API || 'https://plush-hop-backend.onrender.com'
```
Rồi commit/push → GitHub Pages tự deploy trong ~20 giây.

## Lưu ý
- Lần đầu truy cập sau 15 phút ngủ có thể mất ~1 phút để Render thức service.
- Không commit `DB_URL`, `ADMIN_PASSWORD` hay tệp SQLite lên GitHub.
- Nạp tiền thật có yếu tố pháp lý tại VN: admin phải đối chiếu tiền thực trước khi duyệt lệnh; code không tự xác nhận ngân hàng/on-chain.
- Phí mỗi lượt chơi cố định (`play_cost`, mặc định 1.000 VND), không tăng dần khi thua.
