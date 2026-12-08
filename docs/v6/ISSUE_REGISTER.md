# V6 — Sổ issue sau V6.0

Baseline sửa: làm trên `6418b51`. Ngày: 08/12/2026.

`FIXED_TESTED` nghĩa là có test đơn vị PASS. Chưa chạy trên UI với lớp thật. `DEFERRED` chưa làm trong V6.0.

## V6-01 — Xóa file HTML trước khi commit

- Mức: P0
- Trạng thái: FIXED_TESTED cho quy tắc chọn file cũ; đường Drive thật NOT RUN
- File: `src/services/curriculum.service.js`, `src/lib/lessonHtmlDrive.js`, `netlify/functions/drive-complete-lesson-html.js`
- Trước: upload truyền `previousFileId` và xóa file cũ trước batch. Hàm Netlify xóa file cũ ngay khi hoàn tất upload.
- Sau: upload không xin xóa file cũ. Commit Firestore xong mới dọn file không còn được trỏ tới. Dọn lỗi thì lưu vẫn thành công và báo còn file chưa dọn. Upload bài tập lỗi thì không commit và không xóa file cũ.
- Test: `src/lib/lessonHtmlDrive.test.js` PASS.
- Chưa làm: SAVE-04 timeout thật, SAVE-10 hai tab, nút khôi phục nháp trong editor. UI nút đó cần duyệt HTML.

## V6-02 — Lưu lỗi đè bản đang sửa

- Mức: P0
- Trạng thái: FIXED_TESTED một phần
- File: `src/pages/admin/Lessons.jsx`
- Trước: `catch` tải lại chương trình và `setDirty(false)`.
- Sau: lỗi lưu chỉ báo lỗi, giữ danh sách và cờ sửa. Mở editor bỏ kết quả nếu chương trình đã đổi.
- Test: `lessonEditorSession.test.js` vẫn chặn lưu sai chương trình. Chưa có test component cho nhánh catch.
- Chưa làm: IndexedDB và nút “Khôi phục bản nháp”.

## V6-03 — Thiếu mốc khóa bị coi là mọi bản ghi

- Mức: P0
- Trạng thái: FIXED_TESTED
- File: `src/lib/courseHistory.js`, `src/pages/admin/Reports.jsx`
- Trước: thiếu `currentCourseStartedAt` hoặc index sai thì `filterRecordsByCourse` trả về cả danh sách. Mốc kết thúc được tính inclusive.
- Sau: một lớp không có lịch sử khóa vẫn xem mọi bản ghi của lớp. Nhiều khóa mà thiếu mốc, hoặc index không hợp lệ, trả về rỗng và khóa nút xóa. Cửa sổ là `[start, end)`.
- Test: `src/lib/courseHistory.test.js` PASS, gồm bản ghi đúng mốc kết thúc không thuộc khóa cũ.
- Không thêm `courseRunId`. Không gọi `switchClassCourse`.

## V6-04 — Attempt nhiều file

- Mức: P0 cho cờ `isLatest`
- Trạng thái: FIXED_TESTED trên helper
- File: `src/lib/submissionAdmin.js`, `src/services/submissions.service.js`
- Trước: sau khi xóa, chỉ một file còn lại được `isLatest`.
- Sau: mọi file còn lại của attempt cao nhất, cùng học sinh và cùng buổi, là latest. Xóa một file của attempt mới không kéo attempt cũ lên. Học sinh khác không bị đổi.
- Test: `src/lib/submissionAdmin.test.js` PASS.
- Hàm hoàn tất nộp trên Netlify đã gán cùng attempt cho cả batch. Chưa chạy lại hàm đó với Drive thật.

## V6-11 — Xóa theo scope đã đổi và báo cáo mới xen giữa

- Mức: P1
- Trạng thái: FIXED_TESTED một phần bằng đọc luồng; chưa có test UI
- File: `src/pages/admin/Reports.jsx`, `src/services/reports.service.js`
- Sau: hộp thoại giữ lớp, khóa, buổi và danh sách id lúc mở. Nếu bộ lọc đổi trước khi xác nhận, hủy xóa. Nếu `latestReportId` trên server đã là báo cáo khác không nằm trong tập xóa, không ghi đè tiến độ. Danh sách chạm 400 dòng thì không xóa báo cáo.

## Còn mở

- V6-05, V6-06, V6-07, V6-08, V6-09, V6-10, V6-12: DEFERRED sang V6.1–V6.6. Không sửa rules.
- ANL-03, ANL-04, ANL-05, HIS-01, RPT-04 phần phân trang, SUB-03 phần query không limit: DEFERRED.
- SAVE-10 revision hai tab: BLOCKED nếu cần field revision mới. Chưa thêm field.
