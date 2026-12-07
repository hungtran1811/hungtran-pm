# V5 — Ma trận hồi quy

Baseline: `0374d21`. Ngày ghi: 08/12/2026.

`PASS` chỉ dùng khi lệnh test đã chạy trong vòng audit này. Các dòng UI ghi `CHƯA CHẠY` vì chưa tái hiện trên dữ liệu test và không dùng lớp thật để ghi.

## Đã chạy

| Việc | Lệnh | Kỳ vọng | Kết quả |
|---|---|---|---|
| Cache admin | `src/lib/adminDataCache.test.js` | Invalidate, logout, force refresh không ghi đè | PASS, 10 test |
| Roster cổng học sinh | `src/pages/student/StudentPortal.roster.test.js` | Giữ tên khi đổi game, không nghe lại khi đổi buổi | PASS, 6 test |
| Lưu bài giảng | `src/lib/lessonEditorSession.test.js` | Không lưu khi đang tải hoặc sai chương trình; hỏi khi còn sửa | PASS |
| Xóa báo cáo theo khóa | `src/lib/progressReports.test.js` | Khóa khác không nằm trong danh sách xóa đã lọc | PASS |
| Thống kê trạng thái | `src/lib/classAnalytics.test.js` | Đếm `Đang làm`; câu khó khăn mặc định không thành badge đỏ | PASS |
| Bản nộp mới nhất | `src/lib/submissionAdmin.test.js` | File còn lại được gán `isLatest` | PASS |
| Cửa sổ khóa | `src/lib/courseHistory.test.js` | `planCourseSwitch` và lọc theo ngày | PASS |
| Toàn bộ unit | `npm test` | Không hồi quy | PASS, 371/371 |

Chưa chạy `npm run test:rules` hay build trong vòng này. Rules không đổi.

## Chưa chạy — chỉ trên dữ liệu test

| ID | Thao tác | Kỳ vọng | Kết quả |
|---|---|---|---|
| LSN-01 | Sửa bài, đổi chương trình khi chưa lưu | Hỏi trước khi bỏ bản sửa | CHƯA CHẠY |
| LSN-02 | Bấm Lưu khi chương trình mới chưa tải xong | Không ghi bài sang chương trình kia, không xóa bài của chương trình đích | CHƯA CHẠY |
| LSN-03 | Lưu bài lỗi sau bước chuẩn bị Drive | Không báo đã lưu, tải lại đúng chương trình | CHƯA CHẠY |
| RPT-01 | Xóa báo cáo mới nhất của khóa hiện tại khi còn báo cáo khóa cũ | Tiến độ không nhận số khóa cũ | CHƯA CHẠY |
| RPT-02 | Xóa cả buổi khi khóa cũ trùng mã buổi | Báo cáo khóa cũ còn | CHƯA CHẠY |
| RPT-03 | Xóa báo cáo mới nhất khi không còn bản khác trong danh sách đã tải | Không giữ im lặng phần trăm của bản vừa xóa | CHƯA CHẠY |
| ANL-01 | Học sinh `Đang làm` trên thống kê | Không rơi vào nhóm đếm `Đang học` | CHƯA CHẠY |
| ANL-02 | Báo cáo để trống khó khăn | Lớp không bị badge cần hỗ trợ chỉ vì câu mặc định | CHƯA CHẠY |
| GAM-01 | Lưu điểm danh rỗng, mở tab khác | Tab kia về rỗng, không lấy sessionStorage | CHƯA CHẠY |
| GAM-02 | Đổi lớp trên hub game | Không còn tên lớp cũ | CHƯA CHẠY |
| SUB-01 | Làm mới rồi đổi lớp ngay | Bảng không hiện file lớp cũ | CHƯA CHẠY |
| SUB-02 | Làm mới lỗi khi bảng đã có dòng | Giữ dòng cũ và có báo lỗi | CHƯA CHẠY |
| SUB-04 | Xóa nhóm file còn một file cũ hơn | File còn lại là bản mới nhất | CHƯA CHẠY |
| HIS-01 | Mở hồ sơ học sinh đã có khóa cũ và file Drive | Ghi nhận modal chưa hiện `pastCourses` và Drive | CHƯA CHẠY |
| HOT-01 | Vào game, thoát game, đổi buổi, đổi lớp trên cổng học sinh thật | Roster không mất vì query | CHƯA CHẠY trên UI. Test component đã PASS |

## Cố ý không chạy

- Mọi thao tác ghi trên lớp đang dạy.
- `npm run test:rules`. Rules không đổi.
- Đo số read Firestore. Không có fixture lớp trên emulator và không công bố số chưa đo.
