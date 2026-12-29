# Plush Hop — Nhảy Thú Bông

🎮 **Link chơi ngay:** [https://transangca.github.io/plush-hop-game/](https://transangca.github.io/plush-hop-game/)

## Giới thiệu dự án

Plush Hop là trò chơi arcade 3D nhẹ nhàng, lấy cảm hứng từ những chú thú bông len handmade. Người chơi điều khiển một chú thú bông nhảy qua các làn cỏ, đường xe cộ, sông nước (đi trên cuộn len và rùa) và đường ray có tàu sâu bướm lao tới, cố gắng đi xa nhất có thể và thu thập nút để cứu thú bông khi lỡ chân.

Đây là **bản Việt hóa**: toàn bộ giao diện, hướng dẫn, thông báo và tên độ khó đã được dịch sang tiếng Việt, bổ sung font hỗ trợ dấu tiếng Việt, thông báo bản quyền khi vào game và triển khai công khai qua **GitHub Pages** (không dùng Cloudflare).

- **Lĩnh vực:** Trò chơi giải trí / Web game 3D (HTML5, CSS, JavaScript, Three.js) — Việt hóa & phát hành web công khai.
- **Bản quyền game gốc:** Grant Jenkins ([CodePen gốc](https://codepen.io/editor/SangDev-Thanh/pen/01a2990f-4d52-7dda-aa2b-831d26ea9fd4)).
- **Việt hóa bởi:** thanhsangdev ([transangca](https://github.com/transangca)).
- **Kho mã nguồn:** https://github.com/transangca/plush-hop-game

## Cách chơi

- **Máy tính:** dùng **mũi tên** hoặc **WASD** để nhảy; `P` để tạm dừng, `M` để tắt/bật âm thanh, `F` để toàn màn hình.
- **Điện thoại:** **chạm** để nhảy tới trước, **vuốt** để di chuyển sang trái / phải / lùi.
- Tránh xe cộ và tàu sâu bướm (đèn đỏ nhấp nháy báo hiệu), đi trên cuộn len và rùa để băng qua sông — nhảy xuống trước khi bị trôi đi.
- Nhảy liên tiếp **5 lần nhanh** nhận thêm 1 nút; mỗi lượt chơi được cứu 2 lần (5 nút, sau đó 10 nút).
- Có 3 chế độ độ khó: **Dễ**, **Trung bình**, **Khó**, hỗ trợ nhiều hồ sơ người chơi lưu trên trình duyệt.

## Cấu trúc & triển khai

Trang tĩnh thuần HTML/CSS/JavaScript, **không cần build**:

- `src/` — mã nguồn đã Việt hóa (giữ nguyên cấu trúc bản gốc).
- `dist/` — bản sao dùng để deploy; GitHub Pages lấy nội dung từ thư mục này.
- `server/` — backend ví & thanh toán (Node.js + `node:sqlite`): tài khoản, nạp VietQR/USDT, trừ phí lượt chơi cố định, webhook, test tự động. Xem [server/README.md](server/README.md).
- `admin/` — giao diện quản trị (`index.html`): duyệt lệnh nạp, quản lý ví người chơi, cấu hình thanh toán, nhật ký biến động. Chỉ hoạt động khi chạy `server/index.js`.
- `.github/workflows/deploy.yml` — tự động deploy bản tĩnh `dist/` lên GitHub Pages mỗi khi push lên `main`.

Khi sửa `src/`, đồng bộ sang `dist/` rồi push để cập nhật bản chơi. Bản GitHub Pages mở trực tiếp vẫn chơi bình thường ở chế độ không tính phí; để bật nạp tiền và quản trị, chạy `node server/index.js` (xem hướng dẫn trong `server/README.md`).

> **Lưu ý:** việc thu tiền thật để chơi game cần tuân thủ quy định pháp luật hiện hành và chỉ duyệt lệnh nạp khi đã đối chiếu giao dịch thực tế. Hệ thống thiết kế phí cố định, không tăng cược sau thua, không bán lần hồi sinh bằng tiền thật.

## Liên kết

- **Chơi game:** https://transangca.github.io/plush-hop-game/
- **Repository:** https://github.com/transangca/plush-hop-game
- **Tác giả bản gốc:** Grant Jenkins — https://codepen.io/editor/SangDev-Thanh/pen/01a2990f-4d52-7dda-aa2b-831d26ea9fd4
