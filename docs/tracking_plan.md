# Tracking plan: Từ Vựng Pháp

Cập nhật: 23/12/2026

## Mục đích

Biết người học sai ở từ nào, dạng câu nào và có quay lại học không. Trước ngày này web chỉ ghi điểm cả lượt.

## Link cho lớp

`https://tu-vung-phap.netlify.app/?lop=A1-1&hv=L01`

| Tham số | Ý nghĩa | Quy tắc |
|---|---|---|
| `lop` | Mã lớp | Chữ không dấu, số, gạch ngang, tối đa 20 ký tự |
| `hv` | Mã học viên ẩn danh | Như trên. Chỉ được ghi khi có `lop` |

- Mỗi học viên một link. Không dùng tên thật. Danh sách mã ứng với ai chỉ gia sư giữ.
- Trình duyệt nhớ mã sau lần mở đầu. Mở link có mã khác thì đổi sang mã mới.
- Người vào bằng link thường không có mã, nên tách được người ngoài lớp.

## Sự kiện `practice_answers`

Grain: 1 dòng = 1 lượt luyện tập có ít nhất 1 câu đã trả lời.

| Thuộc tính | Ví dụ | Ý nghĩa |
|---|---|---|
| `lesson` | `t01-b1` | Mã bài. `t01` là chủ điểm |
| `session` | `pelovm` | Mã phiên ngẫu nhiên, đổi khi mở tab mới hoặc nghỉ quá 30 phút |
| `done` | `1` | 1 = làm hết 10 câu, 0 = thoát giữa chừng |
| `answers` | `bonjour:l1,a-demain:td` | Các câu đã trả lời, đúng thứ tự làm |
| `lop`, `hv` | `A1-1`, `L01` | Chỉ có khi mở bằng link lớp |

### Cách đọc `answers`

Các câu cách nhau bằng dấu phẩy. Mỗi câu là `mã từ:dạng + kết quả`.

| Ký hiệu | Ý nghĩa |
|---|---|
| `m` / `l` / `t` | Chọn nghĩa / nghe chọn từ / gõ từ |
| `1` / `0` / `d` | Đúng / sai / chỉ sai dấu (vẫn tính là sai khi chấm điểm) |

Mã từ đã bỏ tiền tố chủ điểm. Ghép lại với dữ liệu nội dung: `t01` + `-` + `bonjour` = `t01-bonjour`, là cột `id` trong `data/t01.json`.

Khi phân tích, tách mỗi câu thành một dòng để có bảng `fct_answer` (grain: 1 câu trả lời), rồi nối với `dim_word` theo mã từ.

## Hạn mức

- Umami giới hạn mỗi chuỗi 500 ký tự. Chuỗi `answers` dài nhất với dữ liệu A1 hiện tại là khoảng 329 ký tự.
- Theo trang giá Umami xem ngày 28/11/2026, mỗi sự kiện và mỗi thuộc tính đều tính vào 100.000 event/tháng của gói miễn phí. Một lượt tốn tối đa 7. Ước tính 30 học viên x 5 lượt/tuần x 4 tuần = khoảng 4.200 event/tháng cho riêng sự kiện này.

## Giới hạn cần nêu khi phân tích

- Đóng hẳn tab khi đang làm thì lượt đó không có `practice_answers`, chỉ có `practice_start`.
- Trình chặn quảng cáo có thể chặn Umami, nên số liệu có thể thiếu.
- Học viên dùng chung máy hoặc chuyển link cho nhau thì mã bị lẫn.
- Câu trắc nghiệm có thể đúng do đoán, nên không so thẳng tỷ lệ đúng với câu gõ.
- Mẫu nhỏ (khoảng 14 đến 30 người) chỉ cho thấy xu hướng.

## Quyền riêng tư

Không ghi tên, email hay chữ học viên gõ. Cuối trang có dòng báo cho người học biết trang ghi kết quả ẩn danh, kèm mã đang dùng.

## Nhật ký thay đổi

| Ngày | Thay đổi | Ảnh hưởng tới số liệu |
|---|---|---|
| 23/12/2026 | Mốc nuôi gà từ `[0,1,2,4,6,8]` thành `[0,1,9,27,60,105]` | Không so trực tiếp `pet_feed`, `pet_stage` trước và sau ngày này |
| [ngày deploy] | Thêm `practice_answers`, mã lớp, mã học viên, mã phiên | Trước ngày này không có dữ liệu từng câu |
