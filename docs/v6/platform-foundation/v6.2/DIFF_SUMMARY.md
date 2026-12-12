# V6.2 diff

Baseline `6a7036d`. Không đổi schema, rules, index, auth, flag, route, lockfile, gameplay Spy, sanitizer bài giảng.

## File

- `src/lib/adminDataCache.js`: kết quả về sau khi đã có request mới thì `discarded: true`, không ghi cache.
- `src/lib/adminPanelData.js`: dashboard, báo cáo và feedback bỏ snapshot cũ. Lần refresh sau cùng được giữ.
- `src/lib/analyticsData.js`: tùy chọn không đọc báo cáo; lọc học sinh từ dữ liệu đã có.
- `src/pages/admin/AnalyticsPage.jsx`: bỏ `listStudentsByClassCodes` và bỏ đọc báo cáo khi chỉ cần feedback. Generation chặn ghi đè.
- `src/pages/admin/Reports.jsx`, `Feedback.jsx`: bỏ snapshot `discarded` và request cũ.
- `src/pages/admin/Classes.jsx`: lỗi discarded không hiện toast.
- `src/hooks/useSpySession.js`: listener participant phụ thuộc id và session đã tải, không phụ thuộc cả object.
- `src/lib/adminBackup.js`, `src/pages/admin/Settings.jsx`: backup ghi `complete: false` khi chạm trần hoặc thiếu chương trình.
- Test mới: cache, analytics, dashboard race, Spy listener, điểm danh, roster lookup, thứ tự xóa HTML, rate limit, backup.

## Không làm

- Không bật cờ đang tắt.
- Không gọi `switchClassCourse`.
- Không thêm dependency.
- Không migration, không xóa file production.
- Không sửa `drive-complete-lesson-html.js`. Client vẫn xóa file cũ chỉ sau commit và sau khi đọc lại pointer.

## Quyết định

- Query thừa được bỏ khi output lấy được từ dữ liệu đã tải. Không đổi limit 100 của báo cáo cho caller nào còn cần nó.
- Scan collection lớp trong `classRoster.js` giữ nguyên khi không tìm thấy document. Đã đo số lần gọi trên db giả.
- P0 SEC-03 để owner duyệt rules. Không vá trong checkpoint này.

## V6.3 và sau

- Smoke trình duyệt còn NOT RUN.
- Đọc billed Firestore thật chưa đo.
- Cách ly bài nộp theo khóa học vẫn để V7.
- Analytics admin và cache TTL 90 giây chưa đổi chính sách, chỉ chặn race.
