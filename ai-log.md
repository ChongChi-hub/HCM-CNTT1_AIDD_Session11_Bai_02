# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào và quyết gì |
|---|---|---|---|
| 1 | Đọc lại spec `docs/specs/waiting-list.md` và plan `docs/plans/waiting-list.md`, làm Lô 1 bước Đỏ: viết `tests/waiting-list.test.js` phủ AC1–AC5, chạy `npm test` xác nhận đỏ rồi dừng commit. | Tạo `tests/waiting-list.test.js` (4 test mới), chạy `npm test` báo 8 pass, 4 fail (404 vì chưa có API `/api/waitlist`). | Đọc 4 test mới đối chiếu với AC1–AC5, chạy lại `npm test` thấy đúng 4 test mới đỏ -> Chấp nhận và commit `daaa2ab`. |
| 2 | Làm Lô 1 bước Xanh: thêm bảng `waiting_list` trong `server/db.js`, thêm API `/api/waitlist` và logic tự chuyển lượt FIFO có kiểm tra chồng giờ trong `server/index.js`. Chạy `npm test` rồi dừng. | Sửa `server/db.js` và `server/index.js`, chạy `npm test` báo 12/12 pass. | Đọc diff `server/db.js` và `server/index.js` kiểm tra transaction + `clashCheckStmt`, chạy `npm test` -> Chấp nhận và commit `c951f73`. |
| 3 | Làm Lô 2: cập nhật `src/BookingForm.jsx` và `src/MyBookingsView.jsx` cho danh sách chờ, build và mở trình duyệt thật kiểm tra luồng + tải lại trang + chụp ảnh lưu `evidence/`. | Cập nhật 2 component React, `npm run build` sạch, kiểm tra trên trình duyệt thật và lưu 3 ảnh vào `evidence/`. | Tự kiểm tra kết quả 3 ảnh chụp màn hình và chạy lại `npm test` -> Chấp nhận và commit `2b5cc61`. |

## 2. Kết quả test

| Mốc | Lệnh | Dòng tổng kết (tests, pass, fail) | Dòng lỗi chính | Commit |
|---|---|---|---|---|
| Trước khi làm | `npm test` | `tests 8, pass 8, fail 0` | (không có) | `d9c9337` |
| Đỏ (Lô 1) | `npm test` | `tests 12, pass 8, fail 4` | `404 !== 409` / `404 !== 201` (chưa có `/api/waitlist`) | `daaa2ab` |
| Xanh (Lô 1) | `npm test` | `tests 12, pass 12, fail 0` | (không có) | `c951f73` |
| Xanh cuối (sau Lô 2 & khôi phục) | `npm test` | `tests 12, pass 12, fail 0` | (không có) | `2b5cc61` |

## 3. Thử làm hỏng

| Làm hỏng chỗ nào | Test đỏ hay xanh | Mình làm gì tiếp |
|---|---|---|
| Tạm bỏ dòng `if (stillClashes) continue;` trong `PATCH /api/bookings/:id/cancel` ở `server/index.js` | **Đỏ** (`tests 12, pass 10, fail 2`) — hai test FIFO và test chặn chồng giờ khi chuyển lượt đều đỏ | Lưu kết quả vào `evidence/break-overlap-test.txt`, khôi phục lại `if (stillClashes) continue;`, chạy lại `npm test` xác nhận 12/12 xanh. |

## 4. Một chỗ agent làm lệch hoặc làm thiếu

- Lệch gì: Ban đầu `node_modules` chưa được cài trong `starter-booking-app` nên `npm run build` báo `vite: command not found`, và công cụ `take_screenshot` của trình duyệt không ghi trực tiếp vào thư mục `evidence/` do giới hạn workspace root của MCP.
- Phát hiện bằng cách nào: Quan sát mã lỗi thoát `127` khi chạy `npm run build` và thông báo trả về của subagent trình duyệt.
- Đã xử lý và kiểm lại ra sao: Chạy `npm install` (giữ `node_modules/` trong `.gitignore`), copy 3 ảnh chụp màn hình từ thư mục tạm của subagent vào `evidence/`, chạy lại `npm run build` và `npm test` đạt 12/12.

## 5. Giải thích bằng lời của mình

- **Test nào canh quy tắc, nó gửi gì và mong gì?**
  - Test `xếp hàng chờ theo thứ tự FIFO và tự chuyển lượt khi lịch đang đặt bị hủy`: tạo 1 lịch `booked`, đăng ký 2 người (`Bình`, `Nam`) vào `/api/waitlist`, kiểm tra thứ tự `position` 1 và 2, rồi `PATCH /api/bookings/:id/cancel`; mong đợi lịch cũ giữ nguyên dòng với `status = 'cancelled'`, chỉ có `Bình` được chuyển thành `booked` (`promoted`), còn `Nam` lên vị trí `#1`.
  - Test `không bao giờ chuyển lượt nếu còn lịch Đã đặt khác chồng giờ`: đặt 2 ca liền kề `09:00–10:00` và `10:00–11:00`, cho `Nam` vào hàng chờ xin khung `09:00–11:00`, rồi hủy ca `09:00–10:00`; mong đợi `promotedWaitlistIds` rỗng (`[]`) và chỉ có 1 lịch `booked` trên phòng đó.
  - Test `rời hàng chờ giữ lịch sử và không được tự động đặt khi có người hủy`: cho `Nam` rời hàng chờ (`PATCH /api/waitlist/:id/leave`), sau đó hủy lịch gốc; mong đợi `Nam` giữ trạng thái `left` và người sau (`Bình`) được chuyển lượt.
- **Bộ test còn chưa canh điều gì?**
  - Bộ test API hiện chạy bằng HTTP trực tiếp qua `node:test`, chưa có test tự động cho giao diện React (React UI mới kiểm tra thủ công qua trình duyệt thật). Ngoài ra chưa test trường hợp hủy chuỗi lịch lặp (`scope: 'following'`) có nhiều ngày liên tiếp đều có người chờ.
