# V5 — Bản đồ chức năng

Baseline: `0374d21aa8f09c7754cf9cd085a4de23ffef15da`. Ngày đọc: 08/12/2026.

Đây là những gì hệ thống đang làm. Không đề xuất tính năng mới. Layout và Design System V4 giữ nguyên.

Học sinh vào bằng mã lớp và chọn tên. Không có PIN, OTP hay tài khoản học sinh.

## Giáo viên

| Màn | Đường dẫn | Việc đang làm |
|---|---|---|
| Tổng quan | `/admin` | Số lớp, học sinh cần hỗ trợ, buổi hiện tại, bài nộp Drive của buổi đang mở. Làm mới lỗi thì giữ số liệu cũ. |
| Lớp | `/admin/classes` | Mở, sửa, kết thúc lớp. Đổi buổi. Thêm hoặc gỡ khóa đã học trên thẻ lớp. |
| Học sinh | `/admin/students` | Danh sách theo lớp, sửa hồ sơ, xem modal lịch sử. |
| Báo cáo | `/admin/reports` | Báo cáo tiến độ và file Drive theo lớp, theo buổi, theo khóa đang học hoặc một khóa trong `courseHistory`. |
| Bài giảng | `/admin/lessons` | Sửa chương trình và bài. Lưu cả chương trình vào subcollection `lessons`. |
| Mini game | `/admin/games` | Quay tên, đoán số, lật bài, hộp bí ẩn, Truy tìm gián điệp. Điểm danh dùng chung cho các game này. |
| Bài nộp Drive | `/admin/submissions` | Danh sách file đã nộp của một lớp, lọc buổi và bản mới nhất. |
| Thống kê | `/admin/analytics` | So lớp, phân bố trạng thái, tiến độ, mục cần chú ý. Tải thủ công, không tự chạy khi mở trang. |
| Cài đặt | `/admin/settings` | Tài khoản giáo viên. |

`/admin/feedback` chuyển về báo cáo. `/admin/quiz` và `/admin/scores` chuyển về thống kê.

## Học sinh

| Màn | Đường dẫn | Việc đang làm |
|---|---|---|
| Cổng lớp | `/` rồi `/c/:classCode` | Nhập mã, chọn tên. |
| Trang chủ | `/c/:classCode` | Buổi hiện tại, tiến độ, lối vào bài và sản phẩm. |
| Bài học | `/c/:classCode/learn` hoặc `/lessons` | Mở đúng buổi giáo viên đã mở. Khóa cũ xem ở `/history/:courseIndex`, nội dung là chương trình đang sống, không phải bản chụp. |
| Sản phẩm / nộp bài | `/project`, `/submit` | Báo cáo tiến độ và nộp file Drive khi lớp ở giai đoạn sản phẩm. |

## Dữ liệu giảng dạy chính

- Lớp giữ `curriculumProgramId`, buổi hiện tại, và mảng `courseHistory`.
- Học sinh giữ trạng thái, tiến độ, khó khăn, liên kết sản phẩm, `latestReportId`, và mảng `pastCourses`.
- Báo cáo tiến độ nằm ở collection `reports`, tối đa 200 bản mới nhất mỗi lần nghe theo lớp, 50 bản mỗi học sinh trong modal.
- Bài nộp Drive nằm ở collection `submissions`, lọc theo `classCode`. Bản mới nhất có cờ `isLatest`.
- Điểm danh mini game nằm ở `minigameAttendance/{classCode}` và một bản trong localStorage.
- Bài giảng nhỏ nằm trong subcollection. HTML vượt giới hạn có thể lên Drive khi flag Drive HTML bật.

## Cờ đang tắt

Không bật lại trong V5 trừ khi được yêu cầu riêng.

| Cờ | Giá trị | Hệ quả |
|---|---|---|
| `FEATURE_CODING_SHOWDOWN_ENABLED` | tắt | Không có thẻ Coding Showdown. Chunk editor không nằm trong trang đầu. |
| `FEATURE_CODE_UPLOAD_ENABLED` | tắt | Modal hồ sơ không tải file code. |
| `FEATURE_KNOWLEDGE_FEEDBACK_ENABLED` | tắt | Không có phản hồi buổi học trên admin và học sinh. |
| `FEATURE_SPY_GAME_ENABLED` | bật | Truy tìm gián điệp còn trong hub. |
| `FEATURE_DRIVE_SUBMISSION_ENABLED` | bật | Nộp và xem file Drive. |
| `FEATURE_PROGRESS_REPORTS_ENABLED` | bật | Báo cáo tiến độ cuối khóa. |
| `FEATURE_LESSON_RESOURCES_ENABLED` | bật | Tài nguyên đầu bài. |
| `FEATURE_DRIVE_LESSON_HTML_ENABLED` | bật | HTML bài dài có thể đưa lên Drive. |

## Ngoài phạm vi V5.0

Không thêm phụ huynh, điểm danh buổi học, chat, QR, tài khoản học sinh, hay hoạt động lập trình mới. Không đổi luật mini game.
