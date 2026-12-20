# Maintenance Notes

Tài liệu này gom các việc cần nhớ khi nâng cấp/bảo trì `hungtran-pm`.

## Ưu tiên bảo trì

1. Chạy kiểm tra nền:

```bash
npm ci
npm test
npm run test:migration
npm run test:rules
npm run build
npm run audit:security:gate
```

`npm run ci` và GitHub Actions dùng cùng bộ lệnh trên.

2. Dùng Node 22 theo `.nvmrc`. Firestore Rules tests cần Java/JDK 21 vì chạy Firebase emulator.
3. Ưu tiên update patch/minor cho dependency runtime trước. Các major lớn như Vite, Vitest, Marked, Firebase Admin nên đi bằng branch riêng và smoke test đủ.
4. Sau mọi thay đổi `firestore.rules` hoặc `firestore.indexes.json`, deploy rules/indexes trước khi smoke test production:

```bash
npm run deploy:firestore
```

## Firestore Write Contracts

Các write từ cổng học sinh phải giữ đúng shape vì `firestore.rules` kiểm tra bằng `getAfter()` và field whitelist.

- Phản hồi buổi học (Knowledge Feedback) và Coding Showdown đã gỡ ở V0.3. Không còn write công khai nào vào `knowledgeReports`, `knowledgeReportReceipts`, `knowledgeReportStudentSummaries`, `studentFeedbackIndex`, `showdownSessions` (kể cả `participants`/`responses`), `showdownAnswerKeys`, `showdownQuestions`, `showdownMatrices`. Dữ liệu cũ giữ nguyên, chỉ Admin đọc/ghi; test chặn quyền nằm ở `firestore-rules/retired-features.test.js`. Không xóa các collection này khi chưa có kế hoạch lưu trữ được duyệt.
- Báo cáo tiến độ dự án phải ghi cùng batch:
  - `reports/{generatedId}` với `lessonKey` dạng `L01` / `L02`… (bản cũ `B01` vẫn đọc được)
  - `students/{studentId}` với `latestReportId` trỏ đúng report mới
- Quiz/ôn tập: collection legacy vẫn nằm trong `firestore.rules` để bài nộp cũ an toàn. App không còn UI ghi mới.
- Mini-game **Vụ án** đã bỏ khỏi app; không còn rules `caseSessions` (feature chưa từng deploy production).
- Nộp bài Drive (`submissions`, `submissionUploadSessions`): client không được ghi; chỉ admin đọc `submissions` (UI `/admin/reports`). Function ghi bằng Admin SDK. Xem `docs/student-submission.md`.

## Refactor Rules

- Chỉ tách file lớn sau khi đã có test bao quanh hành vi liên quan.
- Tách theo hành vi, không theo “cho file ngắn lại”. Ví dụ: question engine, scoring, session state machine, editor form, presentation UI.
- Không đổi schema production nếu chưa có script migrate/dry-run và rollback note.
- Với Spy, luôn test bằng ít nhất 2 browser/tab: admin điều khiển, học sinh join và gửi dữ liệu.

## Smoke 5 phút sau push main / deploy Netlify

Không cần deploy Firestore rules nếu không đổi `firestore.rules` / indexes.

1. Netlify: xác nhận env nộp bài (`GOOGLE_*`, `FIREBASE_SERVICE_ACCOUNT`) và `GOOGLE_DRIVE_MATERIALS_ROOT_FOLDER_ID`.
2. Admin → Cài đặt → **Kiểm tra Drive** — cả nộp bài và tài nguyên phải «sẵn sàng».
3. Học sinh: nộp 1–3 file nhỏ hợp lệ (zip/yyz/py/html/pdf/txt) buổi hiện tại; giáo viên thấy đủ bộ file lần nộp mới.
4. Admin → Bài giảng: upload 1 tài nguyên đầu buổi; HS thấy nút tải.
5. Dashboard → **Làm mới**: cột file buổi hiện tại (Lnn) khớp; nếu cache ~90s hoặc lớp Drive lỗi thì bấm lại Làm mới.
6. HTML bài giảng overflow (cần `npm run dev:functions` local / functions mới trên Netlify): nhập ~1.2 MiB → Lưu thành công, badge «Lưu trên Drive»; HS `/learn` thấy đúng iframe. Bài ~200 KiB vẫn Firestore. Tắt functions → bài Drive báo «Không tải được… Thử lại», bài inline vẫn mở.

Không cần deploy Firestore rules cho overflow: tái sử dụng `materialUploadSessions` (deny-all sẵn). Chỉ deploy rules nếu sau này thêm collection session mới.

HTML lớn nằm `HungTranPM - Lesson Materials / LessonHtml / {programId} / Lnn-lecture.html` (không share anyoneWithLink). Cờ `FEATURE_DRIVE_LESSON_HTML_ENABLED` tắt = giữ trần 750 KiB, không upload Drive.

Ghi kết quả vào [`SMOKE_TEST_RESULTS.md`](SMOKE_TEST_RESULTS.md). Checklist đầy đủ: [`SMOKE_TEST_CHECKLIST.md`](SMOKE_TEST_CHECKLIST.md).

Tuỳ chọn: `VITE_SENTRY_DSN` để nhận lỗi Drive 5xx trên production (không bắt buộc).

## Backup Nhẹ

Trang `Cài đặt` có nút tải backup JSON gồm lớp, học sinh và chương trình/bài giảng. Đây là bản xuất dữ liệu để đối chiếu/phục hồi thủ công, chưa phải cơ chế restore tự động.

## Migration bài giảng HTML

- Dùng [`LESSON_HTML_MIGRATION.md`](LESSON_HTML_MIGRATION.md) làm runbook chính thức.
- Lệnh migration mặc định dry-run, bắt buộc `FIREBASE_PROJECT_ID`, abort toàn bộ apply nếu plan có lỗi và tạo `.backups/*.json` trước mọi write.
- Không xóa trường Markdown trong chu kỳ rollout đầu; rollback chỉ chuyển `contentFormat` về `markdown` cho lesson còn nguồn Markdown và không làm trống bài HTML-only.
- Chạy `npm run test:migration` cùng bộ kiểm tra trước deploy.
- Bài mới trong trang Bài giảng để trống HTML; nhập file `.html` rồi xem trước đúng như file gốc. Không viết migration để bọc lại HTML cũ thành skeleton.
