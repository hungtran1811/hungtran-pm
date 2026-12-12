# Đặc tả triển khai V0.2

Chỉ để owner duyệt. V0.1 không sửa `firestore.rules`, index, schema hay client.

Mục tiêu V0.2: học sinh vẫn nhập mã hoặc mở link, chọn tên, vào học. Đọc document học sinh và báo cáo đầy đủ từ client công khai bị chặn sau khi UI không còn cần các field đó. Ghi vẫn chưa xác minh danh tính.

## Thứ tự

1. Chuyển roster cổng học sinh từ `subscribeActiveStudentsByClass` sang response DTO của `class-roster`: chỉ `id` và `fullName`. Giữ `resolveClassCode` cho mã viết tắt và link. Không quét cả collection trên đường vào lớp thành công.
2. Ngừng `subscribeStudent` full document trên cổng học sinh. Kiểm tra id đã lưu còn trong roster hiện tại. Id lệch lớp, inactive hoặc roster lỗi thì xóa lựa chọn và cho chọn lại. Không nuốt lỗi thành danh sách rỗng.
3. Resume bài: hint local theo `student:${classCode}` và id bài. Không đổi field server `lastOpenedLessonId` trong V0.2 nếu owner chưa chấp nhận mất resume máy khác.
4. Báo cáo và link: giữ batch một lần như `submitProgressReport`. Thêm chặn field lạ, độ dài, URL `https`, buổi và phase trên đường ghi hiện có. Idempotency theo lần bấm đang có (`progressReportInFlight`) được giữ. Không tạo proxy Admin SDK để trả lại full document.
5. Nộp Drive: giữ kiểm tra lớp, học sinh active, tên khớp. Không trả `driveFileId`, folder hay token. Lịch sử tên file chuyển sang biên lai local trừ khi Q2 cho giữ.
6. Chỉ sau khi client tương thích: siết rules. `get` và `list` `/students` cho khách thành từ chối. `get` và `list` `/reports` cho khách thành từ chối. Admin giữ nguyên. Không siết trước khi UI hết đọc thẳng.
7. Test emulator: khách `get` học sinh active thất bại. List theo lớp thất bại. `get` báo cáo thất bại. Admin vẫn đọc. Ghi báo cáo hợp lệ cùng lớp vẫn được nếu còn đường ghi đã duyệt. Ghi khác lớp, inactive, field lạ bị từ chối. Test rules cũ đang `assertSucceeds` cho list học sinh phải được đổi thành `assertFails` trong cùng PR rules, không xóa test để cho qua.

## Diff rules dự kiến, chưa áp

Không dán file rules mới vào repo ở V0.1. Hướng sửa khi được duyệt:

- `match /students/{studentId}`: `get, list` chỉ `isAdmin()`. Các `update` công khai chỉ giữ nếu Q1 vẫn cho ghi thẳng. Nếu chuyển ghi sang function, `update` khách cũng thành từ chối và function phải tự kiểm scope vì Admin SDK bỏ rules.
- `match /reports/{reportId}`: `get, list` chỉ admin. `create` giữ điều kiện batch hiện tại cho đến khi có lệnh thay thế.
- Không đụng participant Spy trong V0.2. Việc đó là V0.3.

## Tương thích và rollback

Tab cũ còn cache sẽ gãy khi rules siết nếu chưa tải client mới. Cửa sổ lộ dữ liệu kéo dài đến lúc rules được deploy, không có một lần deploy chung Netlify và Firebase.

Nếu rollback rules làm mở lại P0, không tự revert rules về `get` công khai. Sửa tiếp client hoặc tắt đúng màn nhạy cảm khi owner đồng ý, vẫn để vào bài học.

Backup trước khi đụng rules: bản xuất hiện tại không đủ reports và submissions. V0.2 chưa migrate dữ liệu. Nếu owner muốn siết rules, cần backup có chủ đích cho `students` và `reports` trước, diễn tập restore trên emulator, không restore production trong V0.2.

## Ngoài phạm vi V0.2

Spy bí mật, App Check enforce, backup đầy đủ, Up Level, Course Run, đổi index cho fallback quét lớp. Fallback quét chỉ được giới hạn sau khi có index được duyệt riêng.
