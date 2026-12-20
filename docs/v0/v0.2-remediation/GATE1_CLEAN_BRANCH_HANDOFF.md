# V0.2 Security Remediation — Gate 1 Clean Branch Handoff

Ngày: 2026-12-20. Phạm vi: chỉ port Gate 1 (Option A: tiến độ, báo cáo và dữ liệu dự án cá nhân chỉ Admin truy cập) lên nền `main`. Không có Showdown, không có thay đổi mini-game, chưa làm Gate 2.

Bản này đã cập nhật theo commit corrective: W1, W2, W3 được đưa về semantics của `main` (xem mục 12), `ProductWaterfallPanel.jsx` được khôi phục.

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
| Commit corrective | Commit chứa bản tài liệu này (parent `4610300`); SHA ghi trong báo cáo bàn giao và `git log` |

## 4. File được port (so với `main`)

Rules và server:
- `firestore.rules` — `students`, `reports`, `studentFeedbackIndex`, `projectCodeSubmissions` (+`files`), `knowledgeReportStudentSummaries`, `knowledgeReportReceipts`, `quizAttemptReceipts`, `studentQuizLatest`, `practiceQuizSubmissions`, `classStudentStates`: đọc về Admin-only. `students`/`reports` ghi về Admin-only (học sinh ghi qua function). `projectCodeSubmissions` delete về Admin-only. **`classes` giữ đúng rule `main`** (đọc khi lớp mở và không ẩn, ghi chỉ Admin). Rules Showdown, Spy, mini-game giữ nguyên như `main`.
- Function mới: `netlify/functions/class-context.js`, `student-workspace.js`, `student-action.js`, `_lib/studentCommands.js`.
- Function sửa: `_lib/classRoster.js`, `drive-complete-submission.js` (replay chỉ trả `{ ok, replay }`), `drive-list-my-submissions.js` (403).

Client:
- `src/lib/studentPortalDto.js` (mới) — DTO lớp theo allowlist; DTO workspace chỉ `{ id, fullName }`.
- `src/lib/studentDeviceReceipts.js` (mới) — biên lai trên máy chỉ `kind`, `at`, `lessonKey`, `summary`.
- `src/services/studentGate.service.js`, `students.service.js`, `reports.service.js` — thao tác học sinh đi qua `student-action`.
- `src/features/student-portal/hooks/useStudentClassRoster.js` — lớp qua `class-context`, roster qua `class-roster`, workspace qua `student-workspace` (chỉ merge key allowlist). Con trỏ mini-game lấy realtime từ `subscribeClass` như `main` (mục 12, W3).
- `src/config/firebase.js` — nối emulator chỉ khi `import.meta.env.DEV` và có biến `VITE_*_EMULATOR_HOST`.
- `src/pages/student/`: `StudentPortal.jsx`, `FinalProjectStudentView.jsx`, `ProgressReportView.jsx`, `ProgressReportHistory.jsx`, `ProjectNameSetup.jsx`, `ProjectProductLinks.jsx`, `ProjectExtrasPanel.jsx`, `DriveSubmitPage.jsx`, `SessionCodeUpload.jsx`, `LessonsView.jsx`.
- `src/pages/student/ProductWaterfallPanel.jsx`: **đã khôi phục, giống hệt `main`**. Việc xóa không bắt buộc cho Gate 1: file không được import ở đâu nên không render. `studentPrivacyBoundary.test.js` miễn quét field cho riêng file này và có test FAIL nếu file nào bắt đầu import nó.

Test, probe, harness:
- Mới: `firestore-rules/privacy-gate1.test.js`, `netlify/functions/student-workspace.test.js`, `student-action.test.js`, `drive-complete-submission.test.js`, `src/lib/studentPortalDto.test.js`, `studentDeviceReceipts.test.js`, `src/pages/student/ProgressReportHistory.test.js`, `studentPrivacyBoundary.test.js`, `scripts/security/gate1-api-probe.mjs`, `scripts/security/gate1-browser-smoke.mjs`, `firebase.gate1-smoke.json`.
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

## 6. Compare `main...cursor/v0-2-security-remediation-clean`

Lệnh: `git diff --name-status origin/main...HEAD`.

- 44 file: 18 thêm (gồm tài liệu này), 26 sửa, **0 xóa**.
- Lọc `showdown|Showdown|spy|Spy|minigame|games/`: **rỗng**. Không file Showdown nào bị sửa hoặc xóa; không đổi mini-game (state machine, rules, service, UI Spy/Showdown giữ nguyên `main`).
- `ProductWaterfallPanel.jsx` không còn trong diff.
- Không có secret (quét `AIza…`, private key, `sk-`, `.env`), không có dữ liệu học sinh thật (fixture giả, project `demo-*`), không đổi dependency.

So với `main`, những điểm khác còn lại là của Gate 1 (Option A): dữ liệu riêng chỉ Admin đọc, học sinh ghi qua function, UI học sinh không hiển thị trạng thái. Chi tiết theo W1/W2/W3 ở mục 12.

## 7. Authorization matrix

Học sinh không có tài khoản; "student session" là khách đã chọn tên (không phải danh tính tin cậy) hoặc token có claim `studentId`.

| Dữ liệu | Guest | Student session | Admin | Cơ chế |
| --- | --- | --- | --- | --- |
| Tiến độ, giai đoạn, trạng thái, %, mục tiêu (`students`) | Từ chối | Từ chối (kể cả của mình) | Đọc | Rules + DTO không có field |
| Báo cáo, lịch sử báo cáo (`reports`) | Từ chối | Từ chối | Đọc | Rules; UI chỉ hiện biên lai trên máy |
| Dự án cá nhân: tên, mô tả, chủ đề, tính năng, link | Từ chối | Từ chối | Đọc | Rules + DTO `{ id, fullName }` |
| Trạng thái đề xuất (chưa gửi / chờ / duyệt / từ chối) | Từ chối | Từ chối | Đọc | Rules; không có field/cờ suy ra; `student-action` trả cùng phản hồi, cùng ngưỡng thời gian; UI giống hệt nhau |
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

`npm run probe:gate1` — handler Netlify thật qua HTTP local, rules nạp vào Firestore emulator, dữ liệu giả, project `demo-hungtran-gate1`; script từ chối chạy nếu emulator không local. Kết quả: **58/58 PASS**.

| Probe | Kết quả |
| --- | --- |
| Không session: `student-workspace` không body | 404 |
| Student hợp lệ; tham số giả `role`, `fields`, `reportId`, `projectId`, `fileId` | 200, chỉ `id`, `fullName` |
| IDOR: học sinh lớp khác | 403 |
| `class-context` với `role`, `fields`, `studentId` | 200, chỉ DTO lớp, không `studentAccessCode` |
| GET vào endpoint POST | 405 |
| `student-workspace` 5 trạng thái đề xuất | 200, 1 dạng phản hồi |
| `submit-proposal` 5 trạng thái | 200, 1 dạng phản hồi, không chữ trạng thái; thời gian 608–614 ms |
| `submit-report` 5 trạng thái | 200, 1 dạng phản hồi, không `replay`; thời gian 605–615 ms |
| Dữ liệu sau gửi đề xuất | Đã duyệt, chờ duyệt, legacy: không đổi. Từ chối, chưa gửi: thành `pending` (đúng rule `main`) |
| Dữ liệu sau gửi báo cáo | Chỉ học sinh đã duyệt có báo cáo mới |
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

`npm run smoke:gate1` — Firestore + Auth emulator qua `firebase.gate1-smoke.json` (không sửa `firebase.json`), dữ liệu giả, Vite dev nối emulator, Edge headless qua CDP, không thêm dependency. Ảnh lưu `%TEMP%\hungtran-gate1-clean-smoke` (không commit). Kết quả: **29/29 PASS**.

Phần Student (một browser context):

| Kiểm tra | Kết quả |
| --- | --- |
| Nhập mã lớp → roster không cần đăng nhập; roster không có dữ liệu riêng | PASS |
| Chọn tên → trang chủ (buổi 3/14); không %, báo cáo, tên dự án, link, trạng thái | PASS |
| Banner Spy realtime: lớp seed không có phòng; Admin SDK đặt `activeSpySessionId` khi trang đang mở → banner hiện sau **235 ms** (ngưỡng 5 s; polling 30 s sẽ không đạt) | PASS |
| Bấm "Tham gia" mở view Spy (`?spy=`) | PASS |
| Bài học public hiển thị; không dữ liệu riêng | PASS |
| Trang dự án 3 fixture (đã duyệt / chờ / chưa gửi): text giống hệt nhau, có form đề xuất + báo cáo | PASS |
| Gửi đề xuất qua UI: học sinh mới và đã duyệt cùng phản hồi; tên đã duyệt giữ nguyên; học sinh mới `pending` | PASS |
| Gửi báo cáo qua UI: học sinh đã duyệt và chưa có đề xuất cùng phản hồi; chỉ học sinh đã duyệt có báo cáo trong Firestore | PASS |
| 57 phản hồi function: không dữ liệu riêng/trạng thái; workspace chỉ `fullName,id` | PASS |
| Direct URL từ trình duyệt: `students/*`, `reports/*`, 2 query `students` | 403 |
| Direct URL `classes/SMOKE1` | 200 như `main`, không dữ liệu cá nhân |
| GET `student-workspace?...` | `{"error":"Chỉ hỗ trợ POST."}` |

Phần Admin (browser context riêng):

| Kiểm tra | Kết quả |
| --- | --- |
| `/admin/students` khi chưa đăng nhập | Về trang đăng nhập |
| Admin → Học sinh: thấy tên dự án, trạng thái duyệt, %, đề xuất mới | PASS |
| Admin → Báo cáo & nộp bài: thấy dữ liệu báo cáo | PASS |
| Admin → Báo cáo, buổi 3: báo cáo vừa gửi từ cổng học sinh hiện cho học sinh đã duyệt; học sinh chưa duyệt và chờ duyệt không có | PASS (`approved: on, none: off, pending: off`) |

**Giới hạn môi trường (Firestore emulator HTTP/1.1).** Emulator phục vụ HTTP/1.1. Khi Admin chạy chung profile với các trang học sinh, trang Báo cáo treo ở "Đang tải danh sách lớp..." (tái hiện 7/7 lần). Chẩn đoán trong trang: REST tới emulator trả ngay, Auth token có, nhưng mọi lệnh đọc SDK treo, kèm nhiều request `Listen/channel` chưa đóng, tức pool kết nối HTTP/1.1 của một profile bị nghẽn. Vì vậy harness tách Admin sang browser context riêng (giống giáo viên dùng máy riêng).

Kết luận này chỉ đúng cho emulator. **Smoke không chứng minh staging hay production không bị ảnh hưởng.** Chưa kiểm tra trên Firebase thật (HTTP/2). Trước khi phát hành cần chạy lại kịch bản Admin "Báo cáo & nộp bài" trên staging, gồm cả trường hợp một máy mở đồng thời cổng học sinh và trang Admin.

## 11. Regression

| Lệnh | Kết quả |
| --- | --- |
| `npm run test:rules` | PASS — 69/69 |
| `npm test -- --run` | PASS — 79 file, 436/436 (env Firebase giả `demo-*`, worktree không có `.env`). Log có stack `NetworkError` của happy-dom khi tải CSS CDN trong test bài giảng HTML, có sẵn từ trước, không làm test fail |
| `npm run build` | PASS |
| `npm run test:migration` | PASS — 40/40 |
| `npm run lint` | PASS — 0 lỗi, 836 warning. +7 so với lần trước, đều từ `ProductWaterfallPanel.jsx` khôi phục, giống hệt warning của file này trên `main`. File sửa trong commit corrective không thêm warning |
| `npm run probe:gate1` | PASS — 58/58 |
| `npm run smoke:gate1` | PASS — 29/29 |
| `git diff --check` | PASS |
| Audit dependency | NOT RUN — không đổi dependency |

## 12. W1 / W2 / W3 — trạng thái sau commit corrective

Không có quyết định Owner nào được ghi nhận. Commit corrective đưa cả ba về semantics của `main`, nên không còn thay đổi nào cần Owner chấp nhận như một mở rộng quyền. Các điểm khác `main` còn lại là hệ quả bắt buộc của việc ẩn trạng thái (Gate 1) và được liệt kê để Owner biết.

**W1 — Gửi đề xuất: theo `main`.**

| | `main` | Branch clean |
| --- | --- | --- |
| Ai được ghi | Rules: trạng thái trống hoặc `rejected` | Server chỉ ghi khi `rejected`, hoặc trạng thái trống và chưa có tên legacy, chưa có đề xuất. Tập ghi ⊆ `main` |
| Chờ duyệt | Không ghi | Không ghi (bản port trước cho ghi đè, đã gỡ) |
| Đã duyệt, legacy | Không ghi | Không ghi |
| Phản hồi | Theo UI từng trạng thái | Cùng `200 {"receipt":{"kind":"proposal","summary":"Đã gửi đề xuất dự án"}}` cho mọi trạng thái, cùng ngưỡng thời gian tối thiểu |
| UI | Banner "đang chờ" / ẩn form theo trạng thái | Cùng form cho mọi học sinh, kèm câu: "Nếu em đã gửi đề xuất trước đó, gửi lại chỉ được ghi nhận khi giáo viên yêu cầu em sửa." |

**W2 — Báo cáo tiến độ: theo `main`.**

| | `main` | Branch clean |
| --- | --- | --- |
| Ai được ghi | UI chỉ mở form khi tên dự án đã duyệt | Server chỉ lưu khi `projectNameStatus === 'approved'` (cùng điều kiện `isProjectNameApproved` của `main`, nay được kiểm ở server) |
| Chưa đủ điều kiện | Không có form | Cùng form, cùng phản hồi "Đã gửi báo cáo tiến độ", **không lưu gì** |
| Phản hồi | — | Một dạng cho mọi trạng thái, không còn `replay`; dùng lại `operationId` với nội dung khác cũng trả như lần đầu (không 409) |
| Dữ liệu báo cáo | Học sinh đọc được qua rule `isReadableStudentReport` | Admin-only (Gate 1) |
| UI | Ẩn/hiện theo trạng thái | Cùng form, kèm câu: "Báo cáo chỉ được ghi nhận khi tên dự án của em đã được giáo viên duyệt. Chưa chắc thì em hỏi giáo viên." |

Hệ quả UX Owner cần biết: học sinh chưa được duyệt vẫn thấy "Đã gửi" nhưng báo cáo không được lưu. Đây là cái giá của việc không lộ trạng thái duyệt; câu hướng dẫn chung nói rõ điều kiện ghi nhận.

Timing: `submit-proposal` và `submit-report` chờ tới ngưỡng tối thiểu trước khi trả 200 (mặc định 600 ms, biến tùy chọn `STUDENT_ACTION_MIN_RESPONSE_MS`; không cần đặt env mới). Probe đo 605–615 ms cho mọi trạng thái.

**W3 — Banner Spy: cadence realtime theo `main`.**

- Rule `classes` trả về đúng `main`. Cổng học sinh đăng ký `subscribeClass` như `main`; hook chỉ giữ `activeSpySessionId` và `activeShowdownSessionId`. Các field khác của tài liệu sống bị bỏ (unit test `pickGamePointers` và test portal xác nhận).
- Bằng chứng đây chỉ là con trỏ công khai cấp lớp: hai field là ID phiên do Admin ghi khi mở/đóng phòng (`spy.service.js`, `showdown.service.js`, không đổi). Rules `main` chỉ cho Admin ghi `classes`; test 9b xác nhận khách không ghi được. Tài liệu lớp không có field theo học sinh: test 9b quét key, probe và smoke quét nội dung đều không thấy tên dự án, tiến độ, báo cáo, ghi chú hay trạng thái. Danh sách có mặt (`presentStudentIds`) nằm ở `spySessions/*`, ngoài scope Gate 1 (R7).
- Smoke: banner hiện 235 ms sau khi phòng được mở.
- Khác `main` còn lại: các field lớp khác (buổi hiện tại, buổi mở bài tập) vẫn đến từ `class-context`, làm mới mỗi 30 giây và khi tab được mở lại, như bản port đã review. Mini-game state machine, rules Spy/Showdown không đổi.

| | Trạng thái |
| --- | --- |
| W1 | Theo `main` về quyền ghi; phản hồi đồng nhất. Không cần Owner chấp nhận mở rộng quyền |
| W2 | Theo `main` về điều kiện ghi; dữ liệu Admin-only. Owner cần biết hệ quả UX ở trên |
| W3 | Banner realtime theo `main`. Các field lớp khác vẫn làm mới 30 s như bản port |

## 13. Rủi ro còn lại

- **R2:** Biên lai trên máy (buổi + giờ gửi) thấy được khi dùng chung máy và chọn cùng tên. Không có tên file, tiến độ, nội dung, trạng thái duyệt.
- **R3 (UX):** Học sinh không thấy tên dự án, %, link đã lưu, kết quả duyệt; hệ quả trực tiếp của Option A. Thêm: học sinh chưa duyệt gửi báo cáo thấy "Đã gửi" nhưng không được lưu (W2).
- **R4:** Replay Drive trả 200 cho `driveFileId` đã tồn tại (oracle ID); ID không đoán được, không lộ metadata.
- **R5:** Rules và functions mới chưa deploy. Production vẫn chạy rules cũ (dữ liệu riêng vẫn đọc được trên production) tới khi Owner deploy functions + client rồi rules. Chưa kiểm tra trên staging; mọi bằng chứng ở mục 8–10 là emulator.
- **R6 (thấp):** Ngưỡng 600 ms che chênh lệch ghi/không ghi trong điều kiện bình thường. Nếu Firestore chậm hơn ngưỡng, nhánh có ghi có thể chậm hơn; cần đo lặp, biết đúng tên học sinh, và bị rate limit 40 lần/IP.
- **R7:** Rules Showdown và Spy giữ nguyên `main` theo yêu cầu: guest trong lớp đang mở vẫn đọc được `showdownSessions/*/participants` (tên, điểm) và một phần `spySessions/*` (gồm `presentStudentIds`). Showdown đang tắt cờ; Spy đang bật. Thuộc Gate 2/V0.3, không xử lý trong Gate 1.
- **R8:** Luồng phản hồi kiến thức và upload code (cờ tắt) đọc collection nay Admin-only; bật lại cờ sẽ bị permission-denied tới khi chuyển sang function. Test ranh giới khóa hai cờ ở `false`.

## 14. Rollback

- Code: revert các commit Gate 1 clean (port, ghi SHA, corrective). Không migration, không đổi dữ liệu.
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
| W1, W2, W3 | Theo `main` (mục 12); không còn mở rộng quyền chờ Owner chấp nhận |
| Staging / production | NOT RUN — chưa kiểm tra, không kết luận |
| Production change | Không có |

**Gate 1 security trên branch clean: PASS trên emulator.** Chưa phải Production Ready: cần Owner review, kiểm tra staging (R5), và quyết định Gate 2 cho R7.

Chưa tạo Pull Request, chưa merge, chưa push `main`, chưa deploy production, chưa đổi rules/dữ liệu/secret production, chưa chạy migration thật. Chưa bắt đầu Gate 2.
