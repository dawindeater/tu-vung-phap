# Đăng nhập bằng Google

Người học đăng nhập để giữ tiến độ khi đổi máy. Không đăng nhập vẫn học bình thường.

## Cách hoạt động

- `src/worker.js` xử lý `/api/*`, các trang còn lại là file tĩnh.
- Máy chủ kiểm tra chữ ký mã đăng nhập của Google, rồi cấp cookie phiên 60 ngày. Database chỉ giữ bản băm của mã phiên.
- Database D1 `tu-vung-phap-db` có 3 bảng: `users`, `sessions`, `progress` (xem `migrations/`). Không lưu tên, email.
- Khi hai máy lệch nhau: mỗi bài lấy điểm cao nhất, ngày học lấy hợp, gà lấy tổng thức ăn lớn nhất.
- Đăng xuất thì lưu nốt rồi xóa tiến độ trên máy đó, để dùng chung máy không lẫn dữ liệu.

## Bật đăng nhập

1. Tạo Client ID loại Web application trong Google Cloud Console.
2. Authorized JavaScript origins: `https://tuvungphap.phng.id.vn`. Muốn thử trên máy thì thêm `http://localhost` và `http://localhost:8787`.
3. Dán Client ID vào `GOOGLE_CLIENT_ID` trong `wrangler.jsonc`, commit và push.

Không dùng Client secret. Không đưa Client secret vào repo.

## Đổi cấu trúc database

Thêm file mới trong `migrations/`, không sửa file cũ, rồi chạy `npx wrangler d1 migrations apply DB --remote` trước khi push code dùng cấu trúc mới.
