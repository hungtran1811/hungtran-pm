# V5 — Audit chức năng

Baseline: `0374d21aa8f09c7754cf9cd085a4de23ffef15da`. Ngày: 08/12/2026.

Phương pháp: đọc source tại HEAD. Không ghi Firestore, không dùng lớp thật, không sửa code. Lỗi chưa được đánh dấu đã tái hiện trên UI. Chi tiết từng mã nằm ở `ISSUE_REGISTER.md`.

Test chạy lại trong ngày, không đụng production:

- `src/lib/adminDataCache.test.js`
- `src/pages/student/StudentPortal.roster.test.js`
- `src/lib/progressReports.test.js`
- `src/lib/courseHistory.test.js`

Kết quả: 4 file, 27/27 PASS.

## 1. Bài giảng

File: `src/pages/admin/Lessons.jsx`, `src/services/curriculum.service.js`.

Chỗ đang đúng:

- Mở bài có `openEditorGeneration`. Kết quả tải bài cũ bị bỏ nếu giáo viên đã mở bài khác.
- Lưu bài và lưu chương trình có `savingRef` / `savingProgramRef` để chặn cú bấm thứ hai.
- `saveProgramLessons` ghi một batch. Commit lỗi thì Firestore không nhận một nửa batch.

Chỗ lệch:

- Đổi chương trình gán thẳng `selectedProgramId` (dòng 369). Effect dòng 134–155 thay danh sách bài và tắt cờ `dirty` mà không hỏi. Bản sửa chưa lưu trên màn hình mất (LSN-01).
- `handleSave` (dòng 236–241) ghi `lessons` hiện có vào `selectedProgramId` hiện tại. Nếu bấm Lưu trong lúc chương trình mới chưa tải xong, bài của chương trình cũ có thể ghi đè chương trình mới. `saveProgramLessons` (dòng 555–595) còn xóa bài subcollection không có trong mảng đó (LSN-02).
- `prepareLessonForSave` chạy trước `batch.commit()`. Lỗi commit chỉ hiện toast, không tải lại chương trình (dòng 244–246). File HTML trên Drive có thể đã đổi trong khi Firestore giữ bản cũ (LSN-03).

## 2. Báo cáo và khóa học

File: `src/pages/admin/Reports.jsx`, `src/services/reports.service.js`, `src/lib/courseHistory.js`, `src/lib/progressReports.js`.

Chỗ đang đúng:

- Màn báo cáo có lọc khóa. `scopedReports` dùng `filterRecordsByCourse`.
- `planCourseSwitch` ghi khóa vừa xong vào `courseHistory` và `pastCourses`, rồi xóa `latestReportId` cùng tiến độ hiện tại của học sinh còn hoạt động. Test `courseHistory.test.js` xác nhận hàm này.
- `nextLatestReport` chọn báo cáo mới nhất trong danh sách được truyền vào. Test `progressReports.test.js` xác nhận helper, không xác nhận màn hình đang truyền đúng danh sách.
- Xóa một báo cáo và cập nhật học sinh nằm trong một batch.

Chỗ lệch:

- Xóa một báo cáo truyền `remainingReports: classReports` (dòng 525–528), không phải `scopedReports`. Service (dòng 214–242) dùng danh sách đó để ghi lại `latestReportId`, phần trăm, giai đoạn, trạng thái và khó khăn. Báo cáo khóa cũ còn trong danh sách có thể trở thành hồ sơ khóa hiện tại (RPT-01).
- Xóa cả buổi lấy báo cáo bằng `reportsForStudentLesson(classReports, ...)` (dòng 531–541). Cùng mã buổi ở khóa trước cũng bị xóa (RPT-02).
- Nếu danh sách còn lại không có bản kế tiếp, service chỉ xóa `latestReportId` và `lastReportedAt`, không sửa tiến độ (dòng 237–242). Listener lớp chỉ lấy 200 báo cáo mới nhất (dòng 91–96), nên bản đúng có thể nằm ngoài cửa sổ (RPT-03, RPT-04).

## 3. Modal hồ sơ học sinh

File: `src/ui/components/StudentHistoryModal.jsx`.

Modal tải tối đa 50 báo cáo của học sinh, rồi lọc theo mã lớp hiện tại. Timeline trộn báo cáo các khóa của cùng lớp, không gắn tên khóa.

Modal không đọc `student.pastCourses`. Liên kết sản phẩm trên modal là liên kết hiện tại, không phải liên kết đã lưu khi kết thúc khóa.

Modal không đọc collection `submissions`. File Drive không xuất hiện ở đây. File code chỉ tải khi `FEATURE_CODE_UPLOAD_ENABLED` bật; cờ này đang tắt (HIS-01).

Đây là khoảng trống xem lại, chưa thấy đường xóa nhầm trong modal.

## 4. Thống kê

File: `src/pages/admin/AnalyticsPage.jsx`, `src/lib/analyticsData.js`, `src/lib/classAnalytics.js`, `src/lib/submissionTracking.js`, `src/constants/index.js`.

Chỗ đang đúng:

- Trang không tự nghe realtime. Giáo viên bấm tải.
- `studentsMissingReport` dùng `lastReportedAt` trên học sinh, ngưỡng 7 ngày. Học sinh chưa từng báo cáo bị tính là thiếu khi lớp ở giai đoạn sản phẩm.
- KPI "Cần hỗ trợ" trên đầu trang đếm đúng `currentStatus === 'Cần hỗ trợ'`.

Chỗ lệch:

- `studentStatusDistribution` (dòng 113–122) có nhánh `Đang học`. Giá trị lưu trong `STATUSES` là `Chưa bắt đầu`, `Đang làm`, `Cần hỗ trợ`, `Gần hoàn thành`, `Hoàn thành`. `Đang học` chỉ là nhãn hiển thị của lớp kiểm tra khi trạng thái gốc là `Chưa bắt đầu` (`classFinalMode.js` dòng 107–118). Học sinh đang làm rơi vào nhóm "Khác" (ANL-01).
- `resolveDifficulties` ghi `Chưa có khó khăn gì` khi trạng thái không phải `Cần hỗ trợ` mà ô khó khăn trống. Test `progressReports.test.js` xác nhận hàm này. `classStatusBadge` (dòng 64–68) coi mọi khó khăn khác chuỗi rỗng là cần hỗ trợ, nên câu mặc định cũng kéo badge đỏ. Số `needSupport` ở dòng 93 chỉ đếm trạng thái, nên badge và câu chi tiết có thể lệch nhau (ANL-02).
- `loadAnalytics` lấy học sinh từ `fetchAdminBaseData` rồi gọi `listStudentsByClassCodes` lần nữa (dòng 99–104) (ANL-03).
- `loadAnalyticsByClass` vẫn đọc tối đa 100 báo cáo mỗi lớp. Trang chỉ giữ `feedbacksByClass` và bỏ `reportsByClass` (dòng 106, `analyticsData.js` dòng 14–21) (ANL-04).
- Hàm tải không có số phiên. Request cũ có thể ghi đè request mới (ANL-05).

## 5. Mini game và điểm danh

File: `src/pages/admin/MiniGames.jsx`, `src/services/minigameAttendance.service.js`.

Luật chơi từng game không được đọc để đổi. Chỉ xem điểm danh và vòng đời đổi lớp.

- Không có document, mảng rỗng, và lỗi đọc đều bị xử lý gần như nhau. Mảng rỗng bị coi là chưa có dữ liệu, rồi lấy localStorage hoặc bỏ qua snapshot (dòng 166–168, 192–193). Service nuốt lỗi thành `null` (dòng 21–22) (GAM-01).
- Đổi lớp không xóa danh sách học sinh ngay. Effect nghe điểm danh phụ thuộc cả mã lớp mới và mảng học sinh chưa kịp đổi (dòng 149–198) (GAM-02).
- Lỗi snapshot bị bỏ qua bằng callback rỗng (dòng 196). Snapshot rỗng không cập nhật người có mặt, nên máy khác xóa hết điểm danh sẽ không thấy trên màn này (GAM-01, phần đồng bộ).

Firestore tự nối lại `onSnapshot`. Code không có bước reconnect riêng, và cũng không báo khi listener lỗi.

## 6. Bài nộp Drive

File: `src/pages/admin/Submissions.jsx`, `src/services/submissions.service.js`, `src/lib/submissionAdmin.js`, `src/models/index.js`.

Chỗ đang đúng:

- Effect đổi lớp có cờ `cancelled` (dòng 83–108).
- Model có tên file, kích thước, mime, id Drive, thư mục, lần nộp, `isLatest`, thời điểm nộp.
- Xóa một file đang là bản mới nhất thì `deleteDriveSubmissionAsAdmin` gán `isLatest` cho file kế tiếp cùng buổi.
- Trang lọc bản mới nhất ở client bằng `filterAdminSubmissions`.

Chỗ lệch:

- Nút Làm mới gọi `loadRows` (dòng 66–80), không có cờ hủy. Request của lớp cũ có thể ghi đè lớp mới (SUB-01). Lỗi của đường này xóa `rows` dù màn đang có dữ liệu (SUB-02).
- `listSubmissionsByClass` lấy mọi document cùng `classCode`, không limit và không cửa sổ khóa (SUB-03).
- `deleteDriveSubmissionsAsAdmin` (dòng 57–62) xóa cả nhóm mà không gán lại `isLatest`. Bộ lọc "mới nhất" có thể giấu file còn lại (SUB-04).

## 7. Hotfix V4.5.1

Đã đọc lại và chạy test, không sửa.

- Roster cổng học sinh không phụ thuộc query game. Đổi buổi không tạo listener roster mới. Đổi lớp thì bỏ callback cũ. Test `StudentPortal.roster.test.js`: 6/6 PASS.
- Cache admin có epoch và version theo khóa `active` / `all`. Invalidate, logout, force refresh, hoàn thành sai thứ tự, lỗi rồi thử lại đều có test. `adminDataCache.test.js`: 10/10 PASS.

Không thấy hồi quy của hotfix trong các file vừa đọc. Chi tiết: HOT-01.
