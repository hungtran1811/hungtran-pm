# V0.2 Security Remediation — Gate 1 Clean Branch Handoff

Ngày: 2026-12-20. Phạm vi: chỉ port Gate 1 (Option A: tiến độ, báo cáo và dữ liệu dự án cá nhân chỉ Admin truy cập) lên nền `main`. Không có Showdown, không có thay đổi mini-game, chưa làm Gate 2.

Bản này đã cập nhật theo commit corrective: W1, W2, W3 được đưa về semantics của `main` (xem mục 12), `ProductWaterfallPanel.jsx` được khôi phục.

**Owner đã chọn Option B** (commit corrective thứ hai). W1 và W2 giữ đúng điều kiện ghi của `main`. Phản hồi cho học sinh là một câu trung lập, không xác nhận đã lưu: "Yêu cầu đã được tiếp nhận để kiểm tra. Nếu cần xác nhận kết quả, em hãy hỏi giáo viên." Không còn "Đã gửi", "Đã lưu" hay biên lai trên máy cho đề xuất và báo cáo (mục 12).

## 1. Baseline `main`

| Mục | Giá trị |
| --- | --- |
| `origin/main` khi bắt đầu | `cc4dde30e594da64ccdefc4740aa7795e7df759c` — khớp baseline trong prompt, không có sai khác |
| Worktree | `D:\Code\Project\VibeCoding\hungtran-pm-clean`, tạo mới từ `origin/main` (không dùng worktree Gate 1 cũ) |

## 2. Source tham chiếu

| Mục | Giá trị |
| --- | --- |
| Branch | `cursor/v0-2-security-remediation-gate1` |
| HEAD | `c7ad7836d68df4ed4378f93a7534ae22d13c6303`, parent `92db997d544ba8ffaff032b8af8c81447ad7a359` |
| Commit lấy logic | `a1649ef` (chuyển thao tác cổng học sinh sang function, khóa `students`), `92db997` (Gate 1 vòng 1), `c7ad783` (đóng R1) |
| Commit loại bỏ | `2075f1b` (gỡ Coding Showdown, tắt Spy, hồ sơ V0.1), `7695b03` và `6442978` (chỉ ghi SHA vào docs) |

Cách port: lấy `git diff 7695b03 c7ad783`, bỏ toàn bộ `docs/v0/`, áp bằng `git apply --3way` lên `origin/main`. Không merge, không cherry-pick. Patch áp sạch, không conflict; sau đó chỉnh tay các điểm ở mục 5.

## 3. Branch clean

| Mục | Giá trị |
| --- | --- |
| Branch | `cursor/v0-2-security-remediation-clean` |
| Parent gốc | `cc4dde3` (`origin/main`) |
| Commit port | `97cc04977d8c0c191245f4f00b5a9f0016a5c5ae` (parent `cc4dde3`) |
| Commit ghi SHA | `4610300` |
| Commit corrective (W1/W2/W3 về `main`) | `021e15b10f60c4618a1bf892c1d709bedb631709` (parent `4610300`) |
| Commit corrective Option B | `326166a46c0b896e7df55dbdaec3f4e02dda6a7f` (parent `021e15b`) |
| Commit hardening lỗi ghi W1/W2 | Commit chứa bản tài liệu này (parent `326166a`); SHA ghi trong báo cáo bàn giao và `git log` |
| Pull Request | PR #2 (Draft) do Owner mở. Agent không tạo PR mới, không chuyển PR khỏi Draft |

## 4. File được port (so với `main`)

Rules và server:
- `firestore.rules` — `students`, `reports`, `studentFeedbackIndex`, `projectCodeSubmissions` (+`files`), `knowledgeReportStudentSummaries`, `knowledgeReportReceipts`, `quizAttemptReceipts`, `studentQuizLatest`, `practiceQuizSubmissions`, `classStudentStates`: đọc về Admin-only. `students`/`reports` ghi về Admin-only (học sinh ghi qua function). `projectCodeSubmissions` delete về Admin-only. **`classes` giữ đúng rule `main`** (đọc khi lớp mở và không ẩn, ghi chỉ Admin). Rules Showdown, Spy, mini-game giữ nguyên như `main`.
- Function mới: `netlify/functions/class-context.js`, `student-workspace.js`, `student-action.js`, `_lib/studentCommands.js`.
- Function sửa: `_lib/classRoster.js`, `drive-complete-submission.js` (replay chỉ trả `{ ok, replay }`), `drive-list-my-submissions.js` (403).

Client:
- `src/lib/studentPortalDto.js` (mới) — DTO lớp theo allowlist; DTO workspace chỉ `{ id, fullName }`.
- `src/lib/studentDeviceReceipts.js` (mới) — biên lai trên máy chỉ `kind`, `at`, `lessonKey`, `summary`. Sau Option B chỉ còn dùng cho nộp file Drive (upload thật); đề xuất và báo cáo không ghi, không đọc biên lai.
- `src/services/studentGate.service.js`, `students.service.js`, `reports.service.js` — thao tác học sinh đi qua `student-action`.
- `src/features/student-portal/hooks/useStudentClassRoster.js` — lớp qua `class-context`, roster qua `class-roster`, workspace qua `student-workspace` (chỉ merge key allowlist). Con trỏ mini-game lấy realtime từ `subscribeClass` như `main` (mục 12, W3).
- `src/config/firebase.js` — nối emulator chỉ khi `import.meta.env.DEV` và có biến `VITE_*_EMULATOR_HOST`.
- `src/pages/student/`: `StudentPortal.jsx`, `FinalProjectStudentView.jsx`, `ProgressReportView.jsx`, `ProgressReportHistory.jsx`, `ProjectNameSetup.jsx`, `ProjectProductLinks.jsx`, `ProjectExtrasPanel.jsx`, `DriveSubmitPage.jsx`, `SessionCodeUpload.jsx`, `LessonsView.jsx`.
- `src/pages/student/ProductWaterfallPanel.jsx`: **đã khôi phục, giống hệt `main`**. Việc xóa không bắt buộc cho Gate 1: file không được import ở đâu nên không render. `studentPrivacyBoundary.test.js` miễn quét field cho riêng file này và có test FAIL nếu file nào bắt đầu import nó.

Test, probe, harness:
- Mới: `firestore-rules/privacy-gate1.test.js`, `netlify/functions/student-workspace.test.js`, `student-action.test.js`, `drive-complete-submission.test.js`, `src/lib/studentPortalDto.test.js`, `studentDeviceReceipts.test.js`, `src/pages/student/ProgressReportHistory.test.js`, `ProjectNameSetup.test.js` (Option B), `studentPrivacyBoundary.test.js`, `scripts/security/gate1-api-probe.mjs`, `scripts/security/gate1-browser-smoke.mjs`, `firebase.gate1-smoke.json`.
- Sửa: `firestore-rules/student-flows.test.js`, `src/services/firestoreWriteShapes.test.js`, `src/pages/student/StudentPortal.roster.test.js`, `StudentPhaseHome.test.js`, `FinalProjectStudentView.test.js`, `ProgressReportView.test.js`.
- `package.json` — chỉ thêm script `probe:gate1`, `smoke:gate1`. Không đổi dependency, `package-lock.json` không đổi.

## 5. Phần loại khỏi scope và chỉnh riêng cho nền `main`

Loại hoàn toàn:
- Commit `2075f1b`: toàn bộ file Showdown liệt kê trong prompt (pages, services, hooks, lib, data, components, `scripts/build_showdown_matrix.py`, `showdown_matrix_new.txt`), `CodeEditor.jsx`, `CodeQuestionPanel.jsx`, `App.jsx`, `config/features.js` (Spy vẫn bật như `main`), `useStudentGameEntry.js`, `MiniGames.jsx`, `adminGames.js`, `StudentGameJoinNotice.jsx`, việc bỏ 3 dependency trong `package.json`/`package-lock.json`.
- Docs V0.1/V0.2 và `GATE1_HANDOFF.md` của source; tài liệu này thay thế cho branch clean.

Chỉnh riêng khi port (không có trên source, vì source đã gỡ Showdown và tắt Spy):
1. `firestore.rules`: patch của `92db997` khóa `showdownSessions` (+`participants`, `responses`). Đã trả về đúng rules của `main`.
2. `firestore-rules/privacy-gate1.test.js`: bỏ 3 doc Showdown khỏi danh sách Admin-only để test khớp rules `main`.
3. `src/pages/student/studentPrivacyBoundary.test.js`: thêm `showdown.service.js` vào nhóm module mini-game được phép. `ShowdownStudentView` vẫn nằm sau cờ `FEATURE_CODING_SHOWDOWN_ENABLED = false` như `main`.
4. Browser smoke: phòng Spy giả, phần Admin chạy trong browser context riêng (mục 10), ghi lỗi console khi có check FAIL, `SMOKE_VERBOSE=1` in log Vite.
5. API probe: thêm probe tham số giả (`reportId`/`projectId`/`fileId`; `role`/`fields`/`studentId`).

Commit corrective (đưa W1/W2/W3 về `main`, khôi phục file):
6. `_lib/studentCommands.js`, `student-action.js`: điều kiện ghi đề xuất và báo cáo theo `main`; phản hồi đồng nhất và có ngưỡng thời gian tối thiểu (mục 12).
7. `ProjectNameSetup.jsx`, `ProgressReportView.jsx`: một câu hướng dẫn chung, giống nhau cho mọi học sinh.
8. `firestore.rules`: `classes` về rule `main`. `useStudentClassRoster.js`: thêm `subscribeClass`, chỉ giữ `activeSpySessionId`/`activeShowdownSessionId`. Gỡ hai field này khỏi `toPublicClassDto` (bản port trước đã thêm vào DTO).
9. Khôi phục `ProductWaterfallPanel.jsx`.
10. Test, probe, smoke cập nhật theo các điểm trên (mục 8–10).

Commit corrective Option B (bỏ xác nhận lưu giả):
11. `src/lib/studentPortalDto.js`: hằng `STUDENT_REQUEST_RECEIVED` (câu trung lập). `student-action.js`: `submit-proposal` và `submit-report` trả `200 { message }` cho mọi trạng thái; không `receipt`, `saved`, `reportId`, `replay`. `update-links` giữ "Đã lưu liên kết" vì luôn ghi.
12. `students.service.js`, `reports.service.js`: bỏ `rememberReceipt`, trả về câu của server. `reports.service.js` nhận `operationId` từ form.
13. `ProjectNameSetup.jsx`: toast info + dòng `role="status"` với câu trung lập; không xóa nội dung form; bỏ "lần gửi gần nhất".
14. `ProgressReportView.jsx`: như trên; bỏ badge "Đã gửi", "Máy này đã gửi lúc…", hậu tố "· đã gửi" ở danh sách buổi. `operationId` được giữ khi gửi lại cùng nội dung (server không tạo báo cáo thứ hai), đổi nội dung thì tạo `operationId` mới.
15. `ProgressReportHistory.jsx`: thay danh sách biên lai bằng một câu: "Lịch sử báo cáo do giáo viên quản lý. Muốn biết báo cáo nào đã được ghi nhận, em hỏi giáo viên."
16. Test: `student-action.test.js` (body đúng `{ message }`, không từ khóa lưu, cho 5 trạng thái và gửi lại), `ProgressReportView.test.js`, `ProgressReportHistory.test.js`, `ProjectNameSetup.test.js` (mới), `FinalProjectStudentView.test.js`. Probe thêm bảng Firestore trước/sau. Smoke kiểm tra câu trung lập, không chữ "đã gửi/đã lưu", không biên lai localStorage, đọc trực tiếp báo cáo vừa lưu bị 403, và dùng một browser context cho mỗi học sinh (mục 10).

Commit hardening lỗi ghi W1/W2 (emulator/unit-test, Owner duyệt):
17. `student-action.js`: nhánh lỗi 500 của `submit-proposal` và `submit-report` chờ tới ngưỡng `STUDENT_ACTION_MIN_RESPONSE_MS` như nhánh 200. Không đổi điều kiện ghi, không đổi câu trung lập, lỗi ghi vẫn là 500.
18. `student-action.test.js`: 3 test mới (mục 12, "Lỗi ghi W1/W2").

## 6. Compare `main...cursor/v0-2-security-remediation-clean`

Lệnh: `git diff --name-status origin/main...HEAD`.

- 45 file: 19 thêm (gồm tài liệu này và `ProjectNameSetup.test.js` của Option B), 26 sửa, **0 xóa**. Commit Option B sửa 14 file và thêm 1 file, đều nằm trong tập trên.
- Lọc `showdown|Showdown|spy|Spy|minigame|games/`: **rỗng**. Không file Showdown nào bị sửa hoặc xóa; không đổi mini-game (state machine, rules, service, UI Spy/Showdown giữ nguyên `main`).
- `ProductWaterfallPanel.jsx` không còn trong diff.
- Không có secret (quét `AIza…`, private key, `sk-`, `.env`), không có dữ liệu học sinh thật (fixture giả, project `demo-*`), không đổi dependency.

So với `main`, những điểm khác còn lại là của Gate 1 (Option A): dữ liệu riêng chỉ Admin đọc, học sinh ghi qua function, UI học sinh không hiển thị trạng thái. Chi tiết theo W1/W2/W3 ở mục 12.

## 7. Authorization matrix

Học sinh không có tài khoản; "student session" là khách đã chọn tên (không phải danh tính tin cậy) hoặc token có claim `studentId`.

| Dữ liệu | Guest | Student session | Admin | Cơ chế |
| --- | --- | --- | --- | --- |
| Tiến độ, giai đoạn, trạng thái, %, mục tiêu (`students`) | Từ chối | Từ chối (kể cả của mình) | Đọc | Rules + DTO không có field |
| Báo cáo, lịch sử báo cáo (`reports`) | Từ chối | Từ chối | Đọc | Rules; UI không hiện báo cáo, biên lai hay xác nhận đã lưu |
| Dự án cá nhân: tên, mô tả, chủ đề, tính năng, link | Từ chối | Từ chối | Đọc | Rules + DTO `{ id, fullName }` |
| Trạng thái đề xuất (chưa gửi / chờ / duyệt / từ chối) | Từ chối | Từ chối | Đọc | Rules; không có field/cờ suy ra; `student-action` trả cùng câu trung lập, cùng ngưỡng thời gian; UI giống hệt nhau; không biên lai localStorage |
| Ghi chú Admin (`projectNameReviewNote`) | Từ chối | Từ chối | Đọc | Rules |
| Bài nộp: `submissions`, upload sessions, code + `files` | Từ chối | Từ chối | Đọc | Rules; replay không echo metadata |
| Analytics theo học sinh: feedback, quiz, summaries, receipts, class states | Từ chối | Từ chối | Đọc | Rules |
| Lớp (`classes`) đang mở, không ẩn | Đọc | Đọc | Đọc/ghi | Rule `main` (không đổi). Không chứa dữ liệu theo học sinh (mục 12, W3) |
| Lớp ẩn hoặc không mở | Từ chối | Từ chối | Đọc/ghi | Rule `main` |
| Mã lớp, roster `{ id, fullName }` | Cho phép | Cho phép | — | `class-resolve`, `class-roster` |
| Bài giảng, chương trình active, ngân hàng câu hỏi public | Cho phép | Cho phép | Đọc/ghi | Rules |
| Gửi đề xuất / báo cáo / link / nộp file | Qua function, kiểm tên | Như guest | — | `student-action`, Drive functions |
| Mini-game Spy, Coding Showdown | Như `main` | Như `main` | Như `main` | Ngoài scope Gate 1, giữ nguyên rules `main` |

## 8. Firestore Rules evidence

`npm run test:rules`: **PASS — 3 file, 69/69**.

`firestore-rules/privacy-gate1.test.js`, đối chiếu yêu cầu 7.1:

| Yêu cầu | Ca test | Kết quả |
| --- | --- | --- |
| 1. Guest đọc progress | 1 | Từ chối |
| 2. Student đọc progress của mình | 2 | Từ chối |
| 3. Student đọc progress học sinh khác | 3 | Từ chối |
| 4. Student đọc report | 4 | Từ chối (doc + query) |
| 5. Student đọc project detail / code | 5 | Từ chối (doc, file, subcollection) |
| 6. Student đọc ghi chú Admin | 6 | Từ chối |
| 7. Student đọc metadata bài nộp | 7, 7b | Từ chối |
| 8. Query collection / collection group theo identifier | 10, 11 | Từ chối |
| 9. Claim giả `admin: true` không có Admin record | 10, 11 | Từ chối |
| 10. Admin đọc dữ liệu cần thiết | 8, 9b, 11 | Cho phép |
| 11. Bài giảng, chương trình public | 9 | Cho phép |
| 12. Lớp mở đọc được như `main`, không có field cá nhân; lớp ẩn từ chối; khách không ghi được con trỏ | 9b | Đúng như `main` |
| 13. Rules test hiện hành của `main` | `student-flows.test.js` | PASS (bỏ assertion "khách không đọc `classes`" vì rule `classes` đã về `main`) |

## 9. API / direct URL evidence

`npm run probe:gate1` — handler Netlify thật qua HTTP local, rules nạp vào Firestore emulator, dữ liệu giả, project `demo-hungtran-gate1`; script từ chối chạy nếu emulator không local. Kết quả: **71/71 PASS**.

| Probe | Kết quả |
| --- | --- |
| Không session: `student-workspace` không body | 404 |
| Student hợp lệ; tham số giả `role`, `fields`, `reportId`, `projectId`, `fileId` | 200, chỉ `id`, `fullName` |
| IDOR: học sinh lớp khác | 403 |
| `class-context` với `role`, `fields`, `studentId` | 200, chỉ DTO lớp, không `studentAccessCode` |
| GET vào endpoint POST | 405 |
| `student-workspace` 5 trạng thái đề xuất | 200, 1 dạng phản hồi |
| `submit-proposal` 5 trạng thái | 200, body đúng `{ message }` trung lập, 1 độ dài; không chữ trạng thái hay từ khóa lưu; thời gian 610–615 ms |
| `submit-report` 5 trạng thái | 200, body đúng `{ message }` trung lập, 1 độ dài; không `replay`/`reportId`; thời gian 605–615 ms |
| `submit-report` gửi lại cùng `operationId` (cùng nội dung, khác nội dung), học sinh đã duyệt và chưa gửi | 200 cùng câu trung lập, không 409; số báo cáo không đổi; nội dung lần đầu giữ nguyên |
| Dữ liệu sau gửi đề xuất / báo cáo | Xem bảng Firestore trước/sau bên dưới |

**Ma trận phản hồi W1/W2** (probe, mỗi ô là phản hồi HTTP học sinh nhận được):

| Fixture | W1 `submit-proposal` | Server ghi? | W2 `submit-report` | Server lưu? |
| --- | --- | --- | --- | --- |
| a — đã duyệt | 200 `{ message }` trung lập | Không | 200 `{ message }` trung lập | Có |
| p — chờ duyệt | 200 `{ message }` trung lập | Không | 200 `{ message }` trung lập | Không |
| r — bị từ chối | 200 `{ message }` trung lập | Có (thành `pending`) | 200 `{ message }` trung lập | Không |
| l — legacy (có `projectName`, không trạng thái) | 200 `{ message }` trung lập | Không | 200 `{ message }` trung lập | Không |
| n — chưa gửi | 200 `{ message }` trung lập | Có (thành `pending`) | 200 `{ message }` trung lập | Không |
| a, n — gửi lại cùng thao tác (cùng hoặc khác nội dung) | — | — | 200 `{ message }` trung lập, không 409 | Không thêm |

`{ message }` = `{"message":"Yêu cầu đã được tiếp nhận để kiểm tra. Nếu cần xác nhận kết quả, em hãy hỏi giáo viên."}`. Probe kiểm body bằng đúng chuỗi này và quét các từ `saved`, `persisted`, `createdId`, `reportId`, `receipt`, `replay`, `success`, `Đã gửi`, `Đã lưu`, `thành công`: không có.

**Firestore trước/sau theo fixture** (đọc bằng Admin SDK trên emulator; W1 là `projectNameStatus | projectNameSubmission | projectName`, W2 là số báo cáo của học sinh, không tính báo cáo seed):

| Luồng | Fixture | Trước | Sau | Kỳ vọng | Kết quả |
| --- | --- | --- | --- | --- | --- |
| W1 | a (approved) | `approved \| DuAnBiMat \| DuAnBiMat` | `approved \| DuAnBiMat \| DuAnBiMat` | Không đổi | PASS |
| W1 | p (pending) | `pending \| TenCho \| -` | `pending \| TenCho \| -` | Không đổi | PASS |
| W1 | r (rejected) | `rejected \| - \| -` | `pending \| Ten moi tu probe \| -` | Ghi | PASS |
| W1 | l (legacy) | `- \| - \| Legacy app` | `- \| - \| Legacy app` | Không đổi | PASS |
| W1 | n (none) | `- \| - \| -` | `pending \| Ten moi tu probe \| -` | Ghi | PASS |
| W2 | a (approved) | 0 báo cáo | 1 báo cáo | Ghi | PASS |
| W2 | p (pending) | 0 | 0 | Không đổi | PASS |
| W2 | r (rejected) | 0 | 0 | Không đổi | PASS |
| W2 | l (legacy) | 0 | 0 | Không đổi | PASS |
| W2 | n (none) | 0 | 0 | Không đổi | PASS |
| W2 gửi lại | a (approved) | 1 | 1 (nội dung lần đầu giữ nguyên) | Không đổi | PASS |
| W2 gửi lại | n (none) | 0 | 0 | Không đổi | PASS |
| `student-action` sai tên | 403 |
| File: `drive-list-my-submissions` | 403 |
| File: replay với `driveFileId` của người khác | 200 `{ ok, replay }`, không metadata |
| Endpoint Admin không token | 401 |
| REST `students/*`, `reports/*`, `submissions/*` — guest, student token, claim giả | 403 |
| REST `classes/WEB1` (lớp mở) — 3 vai | 200 như `main`, không chứa dữ liệu theo học sinh |
| REST `classes/HID1` (lớp ẩn) — 3 vai | 403 |
| REST query `reports`/`students` theo `studentId`, `classId`, `projectNameStatus` — 3 vai | 403 |
| Public `curriculumPrograms/*` guest | 200 |
| Admin REST 4 doc riêng; query theo `projectNameStatus` | 200 |

## 10. Browser smoke evidence

`npm run smoke:gate1` — Firestore + Auth emulator qua `firebase.gate1-smoke.json` (không sửa `firebase.json`), dữ liệu giả, Vite dev nối emulator, Edge headless qua CDP, không thêm dependency. Ảnh lưu `%TEMP%\hungtran-gate1-clean-smoke` (không commit). Kết quả: **36/36 PASS**, chạy 3 lần liên tiếp đều 36/36.

Phần Student. Bước 1–2 dùng một browser context. Từ bước trang dự án, mỗi học sinh dùng một browser context riêng, như mỗi em một máy (lý do ở cuối mục này).

| Kiểm tra | Kết quả |
| --- | --- |
| Nhập mã lớp → roster không cần đăng nhập; roster không có dữ liệu riêng | PASS |
| Chọn tên → trang chủ (buổi 3/14); không %, báo cáo, tên dự án, link, trạng thái | PASS |
| Banner Spy realtime: lớp seed không có phòng; Admin SDK đặt `activeSpySessionId` khi trang đang mở → banner hiện sau **235 ms** (ngưỡng 5 s; polling 30 s sẽ không đạt) | PASS |
| Bấm "Tham gia" mở view Spy (`?spy=`) | PASS |
| Bài học public hiển thị; không dữ liệu riêng | PASS |
| Trang dự án 3 fixture (đã duyệt / chờ / chưa gửi): text giống hệt nhau, có form đề xuất + báo cáo; không có trạng thái duyệt | PASS |
| Gửi đề xuất qua UI (chưa gửi, đã duyệt): cùng body `200 { message }` trung lập; trang không có "Đã gửi", "đã gửi", "Đã lưu", "đã lưu", "thành công" | PASS |
| Dữ liệu đề xuất: tên đã duyệt giữ nguyên; học sinh mới thành `pending` cho Admin | PASS |
| Gửi báo cáo qua UI (đã duyệt, chưa đủ điều kiện): cùng body `200 { message }` trung lập, không trường lưu hay ID báo cáo; trang không có chữ xác nhận lưu | PASS |
| Thời gian gửi báo cáo quan sát từ trình duyệt: 1468 ms và 1471 ms (đều ≥ 600 ms) | PASS |
| localStorage của các máy học sinh: không biên lai `proposal`/`report` | PASS |
| Firestore: chỉ học sinh đã duyệt có báo cáo mới | PASS |
| 69 phản hồi function: không dữ liệu riêng/trạng thái; workspace chỉ `fullName,id` | PASS |
| Direct URL từ trình duyệt: `students/*`, `reports/report-secret`, **báo cáo vừa được lưu** (`reports/op_sv-a_…`), 2 query `students` | 403 |
| Direct URL `classes/SMOKE1` | 200 như `main`, không dữ liệu cá nhân |
| GET `student-workspace?...` | `{"error":"Chỉ hỗ trợ POST."}` |

Ảnh `06b-report-none.png` (học sinh chưa đủ điều kiện): dưới nút "Gửi báo cáo" chỉ có câu trung lập, nội dung form giữ nguyên, phần lịch sử là câu "Lịch sử báo cáo do giáo viên quản lý…".

Phần Admin (browser context riêng):

| Kiểm tra | Kết quả |
| --- | --- |
| `/admin/students` khi chưa đăng nhập | Về trang đăng nhập |
| Admin → Học sinh: thấy tên dự án, trạng thái duyệt, %, đề xuất mới | PASS |
| Admin → Báo cáo & nộp bài: thấy dữ liệu báo cáo | PASS |
| Admin → Báo cáo, buổi 3: báo cáo vừa gửi từ cổng học sinh hiện cho học sinh đã duyệt; học sinh chưa duyệt và chờ duyệt không có | PASS (`approved: on, none: off, pending: off`) |

**Giới hạn môi trường (Firestore emulator HTTP/1.1).** Emulator phục vụ HTTP/1.1. Khi Admin chạy chung profile với các trang học sinh, trang Báo cáo treo ở "Đang tải danh sách lớp..." (tái hiện 7/7 lần). Chẩn đoán trong trang: REST tới emulator trả ngay, Auth token có, nhưng mọi lệnh đọc SDK treo, kèm nhiều request `Listen/channel` chưa đóng, tức pool kết nối HTTP/1.1 của một profile bị nghẽn. Vì vậy harness tách Admin sang browser context riêng (giống giáo viên dùng máy riêng).

Cùng giới hạn này xuất hiện ở phần học sinh: sau khoảng 6 lần tải trang đầy đủ trong một context, trang dự án treo ("Could not reach Cloud Firestore backend"), trong khi REST tới emulator vẫn trả ngay. Smoke của commit `021e15b` (chưa có thay đổi Option B), chạy trong worktree tạm, cũng chỉ qua 1/3 lần với đúng lỗi này. Vì vậy đây là lỗi môi trường có từ trước, không phải hồi quy. Harness nay dùng một browser context cho mỗi học sinh, đóng context cũ trước khi mở context mới, và đóng phòng Spy sau khi kiểm tra banner; 3/3 lần chạy đều 36/36. `goto` của harness cũng chờ document mới thay vì `readyState` của trang đang rời đi.

Kết luận này chỉ đúng cho emulator. **Smoke không chứng minh staging hay production không bị ảnh hưởng.** Chưa kiểm tra trên Firebase thật (HTTP/2). Trước khi phát hành cần chạy lại kịch bản Admin "Báo cáo & nộp bài" trên staging, gồm cả trường hợp một máy mở đồng thời cổng học sinh và trang Admin.

## 11. Regression

Chạy lại sau commit hardening lỗi ghi, ngày 2026-12-20 từ 22:45 đến 22:48 (UTC+7). Môi trường: Windows 10.0.26300, PowerShell, worktree `hungtran-pm-clean`, Firebase emulator project `demo-hungtran-gate1`, env Firebase giả, Edge headless. Không chạy Firebase hay Netlify thật. Log lưu ở `%TEMP%\g1-*.log` (không commit).

| Lệnh | Kết quả |
| --- | --- |
| `npm run test:rules` | PASS — 69/69 |
| `npm test -- --run` | PASS — 80 file, 439/439 (gồm 3 test lỗi ghi W1/W2) (env Firebase giả `demo-*`, worktree không có `.env`). Log có stack `NetworkError` của happy-dom khi tải CSS CDN trong test bài giảng HTML, có sẵn từ trước, không làm test fail |
| `npm run build` | PASS |
| `npm run test:migration` | PASS — 40/40 |
| `npm run lint` | PASS — 0 lỗi, 831 warning (836 ở `021e15b`). Giảm 5: `ProgressReportHistory.jsx` 5 → 1 và `ProgressReportView.jsx` 9 → 8 (bỏ icon, component lịch sử biên lai); các file sửa khác không đổi số warning. Warning còn lại trong các file Option B là `no-unused-vars` báo nhầm cho component chỉ dùng trong JSX (config ESLint hiện tại không bật rule JSX) và 3 import thừa trong `reports.service.js` có từ commit port, không đổi ở đây |
| `npm run probe:gate1` | PASS — 71/71 |
| `npm run smoke:gate1` | PASS — 36/36 (3/3 lần) |
| `git diff --check` | PASS |
| Audit dependency | NOT RUN — không đổi dependency |

## 12. W1 / W2 / W3 — trạng thái sau Option B

**Owner đã chọn Option B:** giữ điều kiện ghi của `main`, và UI không được xác nhận đã lưu khi server không lưu. Mọi trạng thái nhận cùng HTTP status, cùng JSON shape, cùng tên field, cùng câu, cùng độ dài và cùng ngưỡng thời gian. Câu duy nhất là: "Yêu cầu đã được tiếp nhận để kiểm tra. Nếu cần xác nhận kết quả, em hãy hỏi giáo viên." Câu này không nói đã gửi hay đã lưu, nên đúng cho cả trường hợp có ghi và không ghi.

**W1 — Gửi đề xuất: ghi theo `main`, phản hồi trung lập.**

| | `main` | Branch clean (Option B) |
| --- | --- | --- |
| Ai được ghi | Rules: trạng thái trống hoặc `rejected` | Server chỉ ghi khi `rejected`, hoặc trạng thái trống và chưa có tên legacy, chưa có đề xuất. Tập ghi ⊆ `main` |
| Chờ duyệt | Không ghi | Không ghi |
| Đã duyệt, legacy | Không ghi | Không ghi |
| Phản hồi | Theo UI từng trạng thái | `200 { message }` trung lập cho mọi trạng thái; không `receipt`, `saved`, `success`, `createdId` |
| UI | Banner "đang chờ" / ẩn form theo trạng thái | Cùng form cho mọi học sinh. Sau khi gửi: toast info và một dòng `role="status"` với câu trung lập; nội dung form giữ nguyên; không biên lai trên máy. Câu hướng dẫn: "Giáo viên duyệt đề xuất và báo kết quả trên lớp. Đề xuất gửi lại chỉ được ghi nhận khi giáo viên yêu cầu em sửa. Muốn đổi tên, em báo giáo viên." |

**W2 — Báo cáo tiến độ: lưu theo `main`, phản hồi trung lập.**

| | `main` | Branch clean (Option B) |
| --- | --- | --- |
| Ai được ghi | UI chỉ mở form khi tên dự án đã duyệt | Server chỉ lưu khi `projectNameStatus === 'approved'` (cùng điều kiện `isProjectNameApproved` của `main`, nay được kiểm ở server) |
| Chưa đủ điều kiện (chờ, từ chối, legacy, chưa gửi) | Không có form | Cùng form, cùng câu trung lập, **không lưu gì** |
| Gửi lại cùng thao tác | — | Cùng câu trung lập, không 409, không `replay`; không tạo báo cáo thứ hai, nội dung lần đầu giữ nguyên |
| Dữ liệu báo cáo | Học sinh đọc được qua rule `isReadableStudentReport` | Admin-only (Gate 1). Học sinh đọc trực tiếp báo cáo vừa lưu: 403 (smoke) |
| UI | Ẩn/hiện theo trạng thái; lịch sử báo cáo | Cùng form; không badge "Đã gửi", không "Máy này đã gửi lúc…", không đánh dấu buổi đã gửi; lịch sử thay bằng câu "Lịch sử báo cáo do giáo viên quản lý…". Câu chung: "Báo cáo chỉ được ghi nhận khi tên dự án của em đã được giáo viên duyệt. Chưa chắc thì em hỏi giáo viên." |

Không còn xác nhận lưu giả: học sinh chưa đủ điều kiện không thấy "Đã gửi" hay "Đã lưu" ở response, toast, trang hay localStorage (unit test, probe, smoke). Học sinh đủ điều kiện cũng không nhận trường lưu hay ID báo cáo; xác nhận kết quả là việc của giáo viên trên Admin.

Ngoài phạm vi W1/W2 và giữ nguyên: `update-links` trả "Đã lưu liên kết" vì luôn ghi; nộp file Drive giữ biên lai trên máy vì là upload thật. Biên lai `proposal`/`report` cũ còn trong localStorage của máy (nếu có) không còn được đọc hay hiển thị.

Timing: `submit-proposal` và `submit-report` chờ tới ngưỡng tối thiểu trước khi trả 200 hoặc 500 (mặc định 600 ms, biến tùy chọn `STUDENT_ACTION_MIN_RESPONSE_MS`; không cần đặt env mới). Probe đo 600–610 ms cho mọi trạng thái (lần chạy 2026-12-20 22:45).

**Lỗi ghi W1/W2** (unit test, `netlify/functions/student-action.test.js`, Firestore được mock):

| Test | Cách gây lỗi | Kỳ vọng | Kết quả |
| --- | --- | --- | --- |
| W1: lỗi ghi đề xuất | `studentRef.update` throw, với học sinh bị từ chối và chưa gửi (hai trạng thái có ghi) | HTTP 500, body đúng `{"error":"Không lưu được thao tác."}`; không có câu trung lập, `message`, `saved`, `success`, `receipt`, `createdId`, "Đã gửi", "Đã lưu"; dữ liệu học sinh không đổi, không có lệnh ghi | PASS |
| W2: lỗi transaction báo cáo | `db.runTransaction` throw, với học sinh đã duyệt và chưa gửi | HTTP 500, cùng body lỗi; không có câu trung lập, `saved`, `success`, `receipt`, `replay`, `reportId`; không có report, snapshot học sinh không đổi, không có lệnh ghi | PASS |
| Timing nhánh 500 | Ngưỡng 60 ms, cả `update` và transaction đều lỗi | Mỗi phản hồi 500 ≥ 55 ms | PASS |

Kiểm tra ngược: khi tạm gỡ bước chờ ở nhánh 500, test timing FAIL (`expected 0 to be greater than or equal to 55`); khôi phục thì PASS. Học sinh đã duyệt, chờ duyệt, legacy không có lệnh ghi đề xuất nên không thể gặp lỗi ghi và vẫn nhận câu trung lập, đúng như trước.

Không có false-success response: request hợp lệ nhận câu trung lập 200; ghi thất bại nhận 500 kèm câu lỗi; không trường hợp nào trả câu trung lập khi lệnh ghi bắt buộc bị lỗi. Giới hạn: Firestore được mock trong unit test; chưa gây lỗi ghi thật trên emulator hay staging.

**W3 — Banner Spy: cadence realtime theo `main`.**

- Rule `classes` trả về đúng `main`. Cổng học sinh đăng ký `subscribeClass` như `main`; hook chỉ giữ `activeSpySessionId` và `activeShowdownSessionId`. Các field khác của tài liệu sống bị bỏ (unit test `pickGamePointers` và test portal xác nhận).
- Bằng chứng đây chỉ là con trỏ công khai cấp lớp: hai field là ID phiên do Admin ghi khi mở/đóng phòng (`spy.service.js`, `showdown.service.js`, không đổi). Rules `main` chỉ cho Admin ghi `classes`; test 9b xác nhận khách không ghi được. Tài liệu lớp không có field theo học sinh: test 9b quét key, probe và smoke quét nội dung đều không thấy tên dự án, tiến độ, báo cáo, ghi chú hay trạng thái. Danh sách có mặt (`presentStudentIds`) nằm ở `spySessions/*`, ngoài scope Gate 1 (R7).
- Smoke: banner hiện 235 ms sau khi phòng được mở.
- Khác `main` còn lại: các field lớp khác (buổi hiện tại, buổi mở bài tập) vẫn đến từ `class-context`, làm mới mỗi 30 giây và khi tab được mở lại, như bản port đã review. Mini-game state machine, rules Spy/Showdown không đổi.

| | Trạng thái |
| --- | --- |
| W1 | Option B: ghi theo `main`; phản hồi trung lập, không xác nhận lưu |
| W2 | Option B: lưu theo `main`; phản hồi trung lập, không xác nhận lưu; dữ liệu Admin-only |
| W3 | Banner realtime theo `main`. Các field lớp khác vẫn làm mới 30 s như bản port |

## 13. Rủi ro còn lại

- **R2:** Biên lai trên máy chỉ còn cho nộp file Drive (buổi + giờ nộp), thấy được khi dùng chung máy và chọn cùng tên. Không có tên file, tiến độ, nội dung, trạng thái duyệt. Đề xuất và báo cáo không còn biên lai.
- **R3 (UX):** Học sinh không thấy tên dự án, %, link đã lưu, kết quả duyệt; hệ quả trực tiếp của Option A. Với Option B, học sinh cũng không biết đề xuất hay báo cáo đã được lưu chưa và phải hỏi giáo viên; nội dung form được giữ lại sau khi gửi để tránh mất bài.
- **R4:** Replay Drive trả 200 cho `driveFileId` đã tồn tại (oracle ID); ID không đoán được, không lộ metadata.
- **R5:** Rules và functions mới chưa deploy. Production vẫn chạy rules cũ (dữ liệu riêng vẫn đọc được trên production) tới khi Owner deploy functions + client rồi rules. Chưa kiểm tra trên staging; mọi bằng chứng ở mục 8–10 là emulator.
- **R6 (thấp):** Ngưỡng 600 ms che chênh lệch ghi/không ghi trong điều kiện bình thường, kể cả nhánh lỗi 500. Khi hạ tầng lỗi, mã 500 vẫn chỉ xuất hiện ở trạng thái có ghi, nên gián tiếp cho biết trạng thái đó; cần lỗi Firestore thật mới quan sát được. Nếu Firestore chậm hơn ngưỡng, nhánh có ghi có thể chậm hơn; cần đo lặp, biết đúng tên học sinh, và bị rate limit 40 lần/IP.
- **R7:** Rules Showdown và Spy giữ nguyên `main` theo yêu cầu: guest trong lớp đang mở vẫn đọc được `showdownSessions/*/participants` (tên, điểm) và một phần `spySessions/*` (gồm `presentStudentIds`). Showdown đang tắt cờ; Spy đang bật. Thuộc Gate 2/V0.3, không xử lý trong Gate 1.
- **R8:** Luồng phản hồi kiến thức và upload code (cờ tắt) đọc collection nay Admin-only; bật lại cờ sẽ bị permission-denied tới khi chuyển sang function. Test ranh giới khóa hai cờ ở `false`.

## 14. Rollback

- Code: revert các commit Gate 1 clean (port, ghi SHA, corrective, Option B). Không migration, không đổi dữ liệu.
- Rules (khi đã deploy): deploy lại `firestore.rules` của `cc4dde3`. Rollout khuyến nghị: functions + client trước, rules sau; rollback theo thứ tự ngược lại.
- Dữ liệu: không đổi nên không cần khôi phục.

## 15. Kết luận và xác nhận

| Gate | Trạng thái |
| --- | --- |
| Branch tạo trực tiếp từ `origin/main` đã xác minh | PASS |
| Không có diff Showdown / mini-game, không file bị xóa | PASS |
| Rules | PASS (emulator) |
| API / direct URL / IDOR / guest | PASS (emulator) |
| Browser smoke Student + Admin | PASS (emulator, giới hạn HTTP/1.1 ở mục 10) |
| Unit, build, migration, lint | PASS |
| W1, W2 (Option B) | Ghi theo `main`; phản hồi trung lập, không false-success ở response, UI, localStorage (mục 9, 10, 12) |
| W3 | Theo `main` (mục 12) |
| Lỗi ghi W1/W2: HTTP 500, không false-success, timing nhánh lỗi | PASS (unit test, Firestore mock) |
| Staging validation (W1, W2, Admin thấy report, học sinh đọc report bị 403, cổng học sinh và Admin cùng lúc trên một máy) | **BLOCKED** — chưa có Firebase project riêng cho staging (mục 16) |
| Production | NOT RUN — không kiểm tra, không thay đổi |
| Production change | Không có |

**Gate 1 security trên branch clean: PASS trên emulator.** Không còn UX xác nhận lưu giả cho đề xuất và báo cáo, mọi lệnh kiểm tra đều chạy và qua. Chưa phải Production Ready: cần Owner review, kiểm tra staging (R5), và quyết định Gate 2 cho R7.

PR #2 vẫn là Draft và chỉ nên chuyển khỏi Draft khi staging gate ở mục 16 đạt. Agent không tạo PR mới, chưa merge, chưa push `main`, chưa deploy production, chưa đổi rules/dữ liệu/secret production, chưa chạy migration thật. Chưa bắt đầu Gate 2.

## 16. Staging validation

**BLOCKED** (kiểm tra ngày 2026-12-20 22:40 UTC+7). Không tạo hạ tầng mới, không chạy gì trên Firebase hay Netlify thật.

- `.firebaserc` chỉ có `default: hungtran-pm`, là production.
- Danh sách Firebase project của tài khoản (chỉ đọc) không có project staging nào cho hungtran-pm. `hungtran-expense-staging` thuộc ứng dụng khác nên không dùng.
- `netlify.toml` không có context staging. Deploy preview dùng biến môi trường Firebase production, nên `submit-proposal`/`submit-report` trên preview sẽ ghi vào dữ liệu production. Vì vậy preview không phải staging an toàn.

| Mục staging | Trạng thái |
| --- | --- |
| W1 5 trạng thái trên Firebase thật | BLOCKED |
| W2 5 trạng thái, gửi lại cùng `operationId`, khác nội dung | BLOCKED |
| Admin thấy report; học sinh đọc report bằng direct URL/query bị 403 | BLOCKED |
| Cổng học sinh và trang Admin "Báo cáo & nộp bài" mở cùng lúc trên một máy (HTTP/2) | BLOCKED |

Điều kiện để bỏ BLOCKED, do Owner tạo hoặc chỉ định: một Firebase project tách khỏi production có rules và functions của branch này; một Netlify site hoặc branch deploy trỏ vào project đó với env không phải production; fixture giả cho 5 trạng thái và một tài khoản Admin test. Khi đó cần chạy lại các mục trên và kiểm tra rollback (deploy lại `firestore.rules` của `cc4dde3` lên staging).

Bằng chứng hiện có cho các mục này chỉ từ emulator (mục 9, 10) và unit test (mục 12).
