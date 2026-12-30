# Plan (TDD theo lô): Danh sách chờ khi phòng đã kín

## Nguyên tắc thực hiện

Làm theo từng lô nhỏ theo chu trình **Đỏ -> Commit test -> Xanh -> Kiểm 4 việc -> Commit code**, đặt điểm dừng rõ ràng sau mỗi lô để kiểm soát rủi ro và giữ git history sạch.

## Lô 1: Cơ sở dữ liệu, API hàng chờ và logic tự chuyển lượt

1. **Bước 1 (Đỏ):** Viết `tests/waiting-list.test.js` phủ các tiêu chí AC1–AC5:
   - Không cho vào hàng chờ khi phòng đang trống.
   - Cho vào hàng chờ khi phòng đã kín (`409`), lưu giữ đúng thứ tự FIFO.
   - Hủy lịch không xóa dòng cũ và tự động chuyển lượt cho người chờ đầu tiên (`waiting` -> `promoted`, tạo `booked` mới).
   - Chặn chồng giờ khi chuyển lượt: nếu vẫn còn lịch `booked` khác chồng giờ với người chờ thì không chuyển lượt người đó.
   - Rời hàng chờ (`left`) không xóa dòng và không được chuyển lượt khi có lịch hủy sau đó.
   - Chạy `npm test` -> **xác nhận test mới đỏ**.
   - **Điểm dừng 1 (Commit `TDD Red: test danh sách chờ`):** Lý do đặt điểm dừng: chốt hợp đồng API và các bất biến nghiệp vụ bằng test trước khi sửa code backend.
2. **Bước 2 (Xanh):**
   - Cập nhật `server/db.js`: thêm bảng `waiting_list`.
   - Cập nhật `server/index.js`: thêm `GET /api/waitlist`, `POST /api/waitlist`, `PATCH /api/waitlist/:id/leave`, và hàm `promoteWaitlistForSlot` chạy trong transaction khi `PATCH /api/bookings/:id/cancel` hủy lịch.
   - Chạy `npm test` -> toàn bộ test (cũ + mới) xanh.
   - **Điểm dừng 2 (Commit `TDD Green: API danh sách chờ và tự chuyển lượt`):** Lý do đặt điểm dừng: xác nhận toàn bộ logic backend và quy tắc không chồng giờ đã ổn định trước khi chạm vào React UI.

## Lô 2: Giao diện người dùng (React) và kiểm chứng trình duyệt

1. **Bước 3 (UI):**
   - Cập nhật `src/BookingForm.jsx`: khi đặt lịch đơn bị `409`, hiển thị tùy chọn `Vào danh sách chờ` gọi `POST /api/waitlist` và thông báo vị trí chờ.
   - Cập nhật `src/MyBookingsView.jsx`: hiển thị mục `Danh sách chờ của tôi` (dạng thẻ theo `AGENTS.md`, ngày `DD/MM/YYYY`), trạng thái (`Đang chờ (#k)`, `Đã được đặt`, `Đã rời`), và nút `Rời hàng chờ` cho mục `Đang chờ`.
   - Chạy `npm run build` và `npm test`.
   - Mở trình duyệt thật kiểm tra: đặt lịch kín -> người thứ 2 vào hàng chờ -> tải lại trang xác nhận còn nguyên -> hủy lịch đầu -> thấy tự động chuyển thành `Đã đặt` -> chụp ảnh lưu vào `evidence/`.
   - **Điểm dừng 3 (Commit `TDD: giao diện danh sách chờ`):** Lý do đặt điểm dừng: hoàn thành tính năng end-to-end và có bằng chứng UI trước khi làm phép thử phá vỡ quy tắc.

## Lô 3: Thử làm hỏng quy tắc "không chồng giờ" khi chuyển lượt

1. Tạm thời bỏ điều kiện kiểm tra chồng giờ với các lịch `booked` khác trong `promoteWaitlistForSlot` (`server/index.js`).
2. Chạy `npm test` để chứng minh test trong `tests/waiting-list.test.js` phát hiện ra vi phạm (đỏ), lưu kết quả vào `evidence/break-overlap-test.txt`.
3. Khôi phục lại điều kiện kiểm tra chồng giờ, chạy lại `npm test` xác nhận xanh 100%.
4. Hoàn thiện `answers.md`, `ai-log.md`, commit và đẩy lên GitHub.
