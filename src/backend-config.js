// Cấu hình điểm kết nối backend (tùy chọn):
// - Mặc định: cùng origin (khi chạy local qua node server/index.js)
// - Để trỏ GitHub Pages tới backend Render: window.PLUSH_HOP_API = 'https://<service>.onrender.com'
// - Hoặc thêm ?backend=https://<service>.onrender.com trên URL
window.PLUSH_HOP_API = window.PLUSH_HOP_API || ''
