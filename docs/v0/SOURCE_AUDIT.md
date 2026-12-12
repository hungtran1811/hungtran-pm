# V0.1 source audit

SHA `cc4dde30e594da64ccdefc4740aa7795e7df759c`. Đối chiếu source và emulator fixture. Không thăm dò production.

Chọn tên là ngữ cảnh trên máy, không phải danh tính. Mã lớp không phải mật khẩu. App Check mặc định `off` và không chứng minh học sinh là ai.

## Phát hiện

| ID | Mức | Quan sát | Hệ quả |
|---|---|---|---|
| A01 | P0 | `firestore.rules` 871–876: `get` học sinh chỉ cần `active == true`. `list` cần active và lớp không ẩn, trạng thái active, completed hoặc archived. Test `rejects a class-wide student list and allows one open class` trong `firestore-rules/student-flows.test.js` xác nhận list theo lớp thành công khi chưa đăng nhập | Document đầy đủ theo `toStudentModel` (`src/models/index.js` 56–105): tên, tiến độ, link dự án, ghi chú duyệt, `pastCourses`, bài đã mở |
| A02 | P0 | `isReadableStudentReport` (`firestore.rules` 657–662) gọi `memberCanRead` (88–89). Hàm đó kiểm tra document học sinh đích còn active trong lớp, không kiểm tra người gọi | Biết `studentId` thì đọc được lịch sử báo cáo và link trong báo cáo. Query thật: `listReportsByStudent` (`reports.service.js` 120–124) |
| A03 | Cao | Update công khai học sinh (`firestore.rules` 878–882) nhận id học sinh và ràng buộc nghiệp vụ, không có danh tính người gọi | Người có mã lớp có thể gửi báo cáo, link, tên dự án hoặc tiến độ bài dưới tên một bạn khác nếu payload hợp lệ. Ràng buộc server giảm request rác, không chặn mạo danh cùng lớp |
| A04 | P0 | Participant lưu `isSpy` và `assignedWord` (`spy.service.js` 260–268 và 471–474). Rule `get` participant (1379–1381) cho người có mặt trong session đọc document đó. `list` phiếu bầu (1390) cho mọi người đọc được session | Vai và từ bí mật nằm cùng document công khai của người chơi. Giấu trên UI không giấu dữ liệu |
| A05 | Cao | Cổng học sinh nghe full document: `subscribeActiveStudentsByClass` (`students.service.js` 97–104) và `subscribeStudent` (`useStudentClassRoster.js` 189–198). Callback chỉ giữ học sinh `active`, không đối chiếu lại `classId` | Đổi lớp mà id cũ còn trong bộ nhớ có thể nhận document của id đó nếu document vẫn active. `fetchClassRoster` tồn tại (`studentGate.service.js` 35–36) nhưng không có caller ngoài định nghĩa |
| A06 | Cao | `drive-list-my-submissions.js` và `drive-create-upload-session.js` kiểm tra lớp, id và tên khớp roster. Admin SDK bỏ qua rules | Biết tên và id là đủ để liệt kê tên file đã nộp hoặc mở phiên upload. Response list đã bỏ `driveFileId` (`submissionStudentNotes.js` 26–40). Token upload và file thật không nằm trong response đó. Chưa kiểm ACL thư mục Drive trên tài khoản thật |
| A07 | Trung bình | Lớp cổng đọc được khi không ẩn và active, completed hoặc archived (`firestore.rules` 63–69, 819–821). Model lớp có `driveFolderId`, `driveSchoolPackFolderId`, `studentAccessCode` (`models/index.js` 28, 45–46) | Nếu document production có các field này, client đọc lớp sẽ nhận chúng. Chưa đọc production nên chưa khẳng định giá trị đang lưu |
| A08 | Trung bình | `classRoster.js` 15–20 quét cả collection `classes` khi không thấy document đúng id hoặc id đã chuẩn hóa. Rate limit roster là Map một process, trần 40 request/IP/cửa sổ (`class-roster.js` 13) | Chi phí đọc khi mã không khớp, không phải bằng chứng đang bị lạm dụng. Không thêm index trong V0.1 |
| A09 | Trung bình | `appCheckMode()` mặc định `off` khi thiếu `APP_CHECK_MODE` (`netlify/functions/_lib/appCheck.js` 11–14). Client chỉ gắn header khi có site key | Chế độ đang deploy không được đọc từ secret. Không bật enforce trong checkpoint này |
| A10 | P1 | Backup JSON trần 500 lớp, 2000 học sinh, bỏ reports, submissions, Spy, điểm danh và file Drive | Bản xuất vận hành, không phải phục hồi thảm họa. Để V0.4 |

## Đường học sinh đang dùng

`App.jsx`: `/` nhập mã, `/c/:classCode` và các route con `learn`, `project`, `lessons`, `history/:courseIndex`, `submit`. `/submit` là hub nộp bài. Admin nằm sau `ProtectedRoute`. Legacy `/admin/quiz` và `/admin/scores` chuyển sang analytics.

Luồng tên: `Home.jsx` gọi `resolveClassCode` rồi điều hướng `/c/...`. Trong lớp, roster là listener Firestore, không phải `class-roster`. Chọn tên ghi `localStorage` key `student:${classCode}`.

Màn chỉ cần `id` và `fullName` để chọn tên (`StudentPicker.jsx` 14–19). Các màn sau dùng thêm field riêng, liệt kê trong ma trận UX.

## Việc rules test đang cho phép

`student-flows.test.js`: list học sinh active theo một lớp mở thì `assertSucceeds` với context chưa đăng nhập. `spy-flows.test.js`: `get` participant của học sinh có mặt thì `assertSucceeds`. Đây là bằng chứng fixture, không phải dữ liệu học sinh thật.
