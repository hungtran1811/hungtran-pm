# Quyết định V0.2

## Đã duyệt

Owner duyệt kiến trúc ba tầng sau review V0.1. Phương án A bị thay bằng allowlist workspace ở spec V0.2 mục 3.1: học sinh chưa xác minh vẫn thấy tên dự án đã duyệt hoặc đang gửi, trạng thái duyệt, phần trăm, giai đoạn và trạng thái hiện tại, cùng cờ `canSubmit*`. Không thấy link, ghi chú duyệt, `pastCourses`, khó khăn, id báo cáo.

Q2 của V0.1 bị supersede ở các field tiến độ và tên dự án. Link và lịch sử báo cáo vẫn chỉ admin, biên lai trên máy.

Spy vẫn tắt. Showdown vẫn đã gỡ khỏi app. Rules Spy và Showdown không đụng.

## Giả định khi làm

- Ô link để trống nghĩa là giữ giá trị server. Xóa thật chỉ khi `confirmClear` có key đó. UI chưa có nút xóa từng link.
- `operationId` là id document báo cáo `op_{studentId}_{operationId}`. Không thêm collection. Gửi lại cùng id và cùng nội dung thì không tạo báo cáo mới. Nội dung khác trả 409.
- Làm mới lớp và workspace mỗi 30 giây khi tab đang hiện, và khi tab được focus. Không poll tab ẩn.
- Lỗi mạng không xóa tên đã nhớ. Roster tải xong mà không còn id thì mới xóa lựa chọn.
