# Issue register V0.1

Chưa sửa các mục dưới đây. Không phải danh sách việc đã làm trong V0.2.

| ID | Mức | Trạng thái | Việc còn lại |
|---|---|---|---|
| A01 | P0 | Mở | `get`/`list` học sinh active vẫn mở trong `firestore.rules`. Chờ duyệt rules sau khi client dùng DTO |
| A02 | P0 | Mở | Đọc báo cáo không gắn người gọi. Phương án A: chỉ admin |
| A03 | Cao | Chấp nhận trong A | Mạo danh cùng lớp khi ghi. Không hứa chặn nếu không có xác minh độc lập |
| A04 | P0 | Tạm hoãn | Spy tắt trên UI. Code và rules còn. Mở lại ở phần game |
| A05 | Cao | Mở | Cổng học sinh vẫn nghe full document. `class-roster` chưa được UI gọi |
| A06 | Cao | Mở một phần | List Drive đã bỏ id file. Vẫn liệt kê tên file khi biết tên |
| A07 | Trung bình | Mở | Model lớp vẫn map `driveFolderId` và `studentAccessCode` nếu document có field. Chưa đọc production |
| A08 | Trung bình | Mở | Fallback quét collection lớp. Không thêm index |
| A09 | Trung bình | Mở | App Check mặc định off |
| A10 | P1 | Mở | Backup JSON không đủ reports, submissions, file Drive |
| SHOWDOWN-RULES | Trung bình | Mở, chờ duyệt | Code Showdown đã xóa. Rules và index trong repo vẫn giữ collection Showdown vì chưa được phép đổi rules. Chưa deploy |

Up Level, Course Run, Enrollment không nằm trong việc này.
