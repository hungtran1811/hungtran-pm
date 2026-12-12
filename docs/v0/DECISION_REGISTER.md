# Quyết định cần owner chọn trước V0.2

Chưa triển khai. Chưa bật Up Level, Course Run, Enrollment. Không gọi `switchClassCourse`.

## Q1. Dữ liệu riêng của học sinh

**Đã chốt 12/12/2026: phương án A.**

Không đăng nhập. Vào lớp vẫn là mã hoặc link, rồi chọn tên. Lịch sử báo cáo, link cũ, ghi chú duyệt và hồ sơ đầy đủ chỉ admin đọc. Ghi báo cáo và nộp file vẫn một bước như nay, gắn tên chưa xác minh.

Không hứa bạn cùng lớp không mạo danh được thao tác ghi. Rủi ro đó được chấp nhận trong phương án A, không gọi là đã hết.

Phương án B: học bài vẫn mở. Thao tác riêng thêm một phiên do giáo viên cấp cho máy đó, không PIN, không OTP, không tài khoản. Phiên chỉ vì chọn tên thì không giải quyết mạo danh. Có thêm thao tác cho giáo viên.

Nếu owner muốn vừa xem lịch sử riêng trên mọi máy vừa không có cách xác minh độc lập: ghi `BLOCKED` cho phần đó. Không nới rules để giả vờ đã riêng tư, và không tự gỡ màn hình.

## Q2. Field được phép hiện sau khi chọn tên

Đi cùng phương án A, dùng mặc định đã nêu lúc chọn. Owner có thể tách từng dòng trước khi code V0.2.

| Field | Quyết định đi cùng A |
|---|---|
| Tên trên roster | Hiện, chỉ `id` và `fullName` |
| Bài giảng của lớp | Giữ như hiện tại |
| Tên dự án, trạng thái duyệt, ghi chú từ chối | Chỉ admin |
| Bốn link dự án | Chỉ admin |
| Phần trăm, giai đoạn, trạng thái, khó khăn đã lưu | Chỉ admin |
| Nội dung các báo cáo cũ | Chỉ admin |
| Tên file đã nộp các lần trước | Chỉ admin |
| Bài đã mở để resume | Trên máy đang dùng. Máy khác không đọc từ server |
| Biên lai lần gửi hoặc lần nộp vừa xong | Trên máy đang dùng |

Gửi báo cáo và nộp file vẫn một bước. Form không còn được điền sẵn từ hồ sơ server.

## Q3. Spy

**Đã chốt 12/12/2026:** tắt tạm trên giao diện bằng `FEATURE_SPY_GAME_ENABLED = false`. Code Spy giữ lại. Bật lại khi làm phần game. Không xóa luật chơi.

Coding Showdown đã được yêu cầu xóa khỏi sản phẩm, không giữ để bật lại.

## Q4. App Check

Giữ `off` cho đến khi có lịch bật `monitor` rồi `enforce` trên bản xem trước. Không coi App Check là đăng nhập.

## Không mở trong V0

Up Level, Course Run, đổi mã lớp, migration học sinh, quét lại lịch sử khóa.
