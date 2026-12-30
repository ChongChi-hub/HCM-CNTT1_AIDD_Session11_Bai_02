# Trả lời S11 Bài 15 — Danh sách chờ khi phòng đã kín

## 1. Tài liệu thiết kế và kế hoạch TDD

- **Spec đầy đủ:** [docs/specs/waiting-list.md](docs/specs/waiting-list.md) (chốt 5 điểm mơ hồ: thứ tự FIFO theo `id`, tự động chuyển lượt thành `booked`, xử lý trùng một phần giờ an toàn, không áp dụng cho lịch lặp, rời hàng chờ chuyển sang `left` không xóa dòng; kèm tiêu chí nghiệm thu AC1–AC5 và phần Không làm).
- **Kế hoạch TDD theo lô có điểm dừng:** [docs/plans/waiting-list.md](docs/plans/waiting-list.md) (3 lô với các điểm dừng: sau test đỏ, sau backend xanh, sau giao diện & kiểm chứng trình duyệt).

## 2. Minh chứng kiểm thử trên trình duyệt thật

1. [evidence/01-conflict-waitlist-button.png](evidence/01-conflict-waitlist-button.png): Đặt trùng giờ trả 409 và hiển thị nút `Vào danh sách chờ`.
2. [evidence/02-waitlist-after-reload.png](evidence/02-waitlist-after-reload.png): Sau khi tải lại trang (`reload`), mục chờ `Họp chờ lượt` vẫn hiển thị ở `Danh sách chờ của tôi` với trạng thái `Đang chờ (#1)`.
3. [evidence/03-promoted-after-cancel.png](evidence/03-promoted-after-cancel.png): Sau khi hủy `Lịch giữ phòng`, lịch cũ chuyển thành `Đã hủy` (không bị xóa), `Họp chờ lượt` tự động chuyển thành lịch `Đã đặt`, và mục chờ đổi sang `Đã được đặt`.

## 3. Thử làm hỏng quy tắc "không chồng giờ" khi chuyển lượt

- **Thao tác làm hỏng:** Trong `server/index.js`, tạm bỏ điều kiện `if (stillClashes) continue;` trong vòng lặp chuyển lượt của `PATCH /api/bookings/:id/cancel`.
- **Kết quả `npm test` (lưu tại [evidence/break-overlap-test.txt](evidence/break-overlap-test.txt)):**
  - `# tests 12, # pass 10, # fail 2` (thoát mã 1).
  - Test `xếp hàng chờ theo thứ tự FIFO và tự chuyển lượt khi lịch đang đặt bị hủy` **đỏ**: cả 2 người chờ (`[1, 2]`) đều bị chuyển thành `booked` chồng lên nhau thay vì chỉ `[1]`.
  - Test `không bao giờ chuyển lượt nếu còn lịch Đã đặt khác chồng giờ` **đỏ**: người chờ khung `09:00–11:00` bị chuyển thành `booked` (`[3]`) dù vẫn còn `Ca sáng 2` (`10:00–11:00`) đang `booked`.
- **Khôi phục:** Bật lại `if (stillClashes) continue;`, chạy lại `npm test` -> `# tests 12, # pass 12, # fail 0`.
