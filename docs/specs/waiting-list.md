# Spec: Danh sách chờ khi phòng đã kín

## 1. Quyết định các điểm còn mơ hồ

| Điểm mơ hồ | Quyết định chọn | Lý do |
|---|---|---|
| Ai tới lượt khi phòng trống? | Theo thứ tự **FIFO** (người đăng ký trước — `id` nhỏ hơn / `created_at` sớm hơn — được xét trước). | Công bằng, dễ hiểu, dễ kiểm chứng thứ tự qua `id` tăng dần trong SQLite. |
| Tự đặt hay chỉ báo? | **Tự động đặt** (`booked`) ngay khi có lịch bị hủy và khung giờ của người chờ hoàn toàn trống; đồng thời đổi trạng thái mục chờ thành `promoted`. | Đáp ứng trực tiếp yêu cầu "có người hủy thì tới lượt", người dùng thấy ngay lịch `Đã đặt` trong `Lịch của tôi` mà không cần trực canh. |
| Trùng một phần giờ | Cho phép vào hàng chờ khi khung giờ xin đặt trùng toàn phần hoặc một phần với lịch đang có (`409`). Khi một lịch bị hủy, hệ thống xét các mục `waiting` giao nhau với lịch vừa hủy theo FIFO, nhưng **chỉ chuyển thành `booked` nếu không trùng bất kỳ lịch `booked` nào khác còn lại**. Nếu vẫn vướng lịch khác, giữ nguyên `waiting` và xét người tiếp theo. | Đảm bảo tuyệt đối bất biến "không bao giờ có hai lịch `Đã đặt` chồng giờ trong một phòng", không bỏ lỡ lượt của người xin khung giờ ngắn hơn vừa khớp chỗ trống. |
| Lịch lặp hằng tuần | **Không hỗ trợ** danh sách chờ cho lịch lặp (`repeatWeekly`). Chỉ áp dụng cho đặt lịch đơn lẻ. | Lịch lặp có nhiều ngày và cơ chế `skipConflicts` riêng; đưa vào hàng chờ sẽ làm phức tạp và dễ sinh xung đột chéo. |
| Người chờ đã bỏ | Cho phép bấm `Rời hàng chờ` để đổi trạng thái mục chờ thành `left` (không xóa dòng khỏi CSDL). Mục `left` không được tự động đặt khi có lịch hủy sau đó. | Giữ nguyên tắc không xóa dữ liệu lịch sử, đồng thời tránh tự động đặt cho người không còn nhu cầu. |

## 2. Quy tắc nghiệp vụ bất biến

1. **Không mất lịch sử:** Không xóa dòng lịch `cancelled` trong `bookings` và không xóa dòng trong `waiting_list`.
2. **Không chồng giờ:** Tại mọi thời điểm, trong cùng một phòng và cùng một ngày, không bao giờ tồn tại hai dòng `bookings` có `status = 'booked'` mà `start_time < other.end_time AND end_time > other.start_time`.
3. **Thứ tự bền vững:** Hàng chờ lưu trong bảng `waiting_list` của SQLite (`id` tự tăng, `created_at`), tải lại trang vẫn giữ nguyên thứ tự.

## 3. Hợp đồng API

- `GET /api/waitlist?owner=<tên>` (tùy chọn `owner`, `roomId`, `date`): trả về danh sách các mục chờ kèm `roomName` và vị trí xếp hàng (`position`, tính theo số mục `waiting` cùng phòng/ngày có khung giờ giao nhau và `id <= item.id`).
- `POST /api/waitlist`: nhận `{ roomId, owner, title, date, startTime, endTime }`.
  - Validate giống `POST /api/bookings`.
  - Nếu phòng đang **trống** khung giờ đó -> trả `409` (`Phòng đang trống trong khung giờ này, hãy đặt trực tiếp`).
  - Nếu `owner` đã có mục `waiting` trùng đúng phòng, ngày, `startTime`, `endTime` -> trả `409` (`Bạn đã có trong danh sách chờ cho khung giờ này`).
  - Hợp lệ -> lưu với `status = 'waiting'`, trả `201` kèm bản ghi vừa tạo.
- `PATCH /api/waitlist/:id/leave`: đổi `status` từ `'waiting'` sang `'left'` (404 nếu không tìm thấy, 409 nếu không còn ở trạng thái `'waiting'`).
- `PATCH /api/bookings/:id/cancel`: sau khi đổi lịch sang `'cancelled'`, chạy chuyển lượt FIFO trong transaction; trả thêm `promotedWaitlistIds` (mảng ID hàng chờ được chuyển thành `booked`).

## 4. Tiêu chí nghiệm thu

- **AC1:** Khi đặt phòng đơn bị `409`, giao diện hiển thị nút `Vào danh sách chờ`; bấm vào sẽ gọi `POST /api/waitlist`, lưu vào SQLite và tải lại trang vẫn thấy trong `Lịch của tôi`.
- **AC2:** Có 2 người (hoặc 2 yêu cầu) vào hàng chờ cùng khung giờ; khi lịch đang giữ phòng bị hủy, người vào trước (`id` nhỏ hơn) được tự động chuyển thành lịch `booked`, người vào sau vẫn ở trạng thái `waiting` (vị trí lên #1).
- **AC3:** Hủy lịch chỉ đổi `bookings.status = 'cancelled'`, không xóa dòng.
- **AC4:** Nếu sau khi hủy một lịch, khung giờ của người chờ vẫn trùng với một lịch `booked` khác đang tồn tại, người đó **không** được chuyển thành `booked` (không vi phạm quy tắc không chồng giờ).
- **AC5:** Người dùng bấm `Rời hàng chờ` chuyển sang trạng thái `left`, tải lại trang vẫn thấy lịch sử, và khi có người hủy sau đó thì mục `left` không được đặt.

## 5. Không làm (Non-goals)

- Không làm hàng chờ cho đặt lịch lặp hằng tuần (`repeatWeekly`).
- Không làm gửi thông báo email, SMS hay thông báo đẩy.
- Không làm cơ chế giữ chỗ tạm thời chờ người chờ bấm xác nhận (tự động đặt ngay).
- Không làm đăng nhập hay phân quyền người dùng.
