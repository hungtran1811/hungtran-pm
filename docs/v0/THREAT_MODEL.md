# Threat model V0.1

SHA baseline `cc4dde30e594da64ccdefc4740aa7795e7df759c`. Không thăm dò production. Không dùng dữ liệu học sinh thật.

Kẻ được giả định: khách chưa chọn tên, học sinh khác biết mã lớp và tên trên roster, trình duyệt còn lựa chọn cũ, người gọi API trực tiếp, người gửi báo cáo hoặc upload lặp lại, giáo viên xóa nhầm. Mã lớp không phải mật khẩu. Chọn tên không phải danh tính.

| Mối đe dọa | Điều kiện | Hậu quả hiện tại | Hướng V0.2, chưa làm |
|---|---|---|---|
| Đọc full document học sinh | `get` khi `active == true`, hoặc `list` theo lớp đang mở | Có tiến độ, link, ghi chú duyệt, `pastCourses` | DTO roster chỉ `id` và `fullName`. Sau khi UI hết đọc thẳng, rules chỉ admin được đọc document |
| Đọc lịch sử báo cáo | Biết `studentId`. Rule kiểm tra học sinh trong báo cáo, không kiểm tra người gọi | Nội dung báo cáo và link cũ | Đọc báo cáo chỉ admin. Biên lai lần vừa gửi nằm trên máy |
| Mạo danh cùng lớp | Payload hợp lệ, đúng tên trên roster | Ghi báo cáo, link hoặc file dưới tên bạn | Phương án A chấp nhận rủi ro này. Vẫn từ chối khác lớp, inactive, sai buổi, field lạ |
| Vai Spy | `isSpy` và `assignedWord` nằm trên participant. Người có mặt `get` được | Vai không bí mật với người đọc document | Spy đang tắt trên UI. Code và rules giữ nguyên đến phần game |
| Upload và danh sách file | Function kiểm tra lớp, id và tên | Biết tên là gọi được list tên file. Không trả id file Drive trong response hiện tại | Giữ upload. Lịch sử tên file không trả cho học sinh chưa xác minh, trừ biên lai local |
| Quét collection lớp | Mã không khớp document id | Fallback trong `classRoster.js` đọc cả collection | Không đổi index trong V0.1. V0.2 không dùng đường quét cho lần vào lớp thành công |
| App Check tắt | `APP_CHECK_MODE` mặc định `off` | Không chặn client lạ, cũng không chứng minh danh tính | Giữ off đến khi có lịch monitor |
| Backup thiếu | Trần 500/2000, bỏ reports và file Drive | Không đủ để phục hồi sau khi siết rules | Backup `students` và `reports` phải được duyệt trước lúc sửa rules |

Showdown đã gỡ khỏi app. Rules trong repo vẫn còn `showdownSessions` vì chưa được phép sửa rules. App không còn gọi các collection đó. Production chưa deploy.
