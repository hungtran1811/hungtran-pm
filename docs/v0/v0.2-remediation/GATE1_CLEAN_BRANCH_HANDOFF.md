# V0.2 Security Remediation — Gate 1 Clean Branch Handoff

Ngày: 2026-12-20. Phạm vi: chỉ port Gate 1 (Option A: tiến độ, báo cáo và dữ liệu dự án cá nhân chỉ Admin truy cập) lên nền `main`. Không có Showdown, không có thay đổi mini-game, chưa làm Gate 2.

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
| Parent trực tiếp | `cc4dde3` (`origin/main`) |
| Commit code + tài liệu | `97cc04977d8c0c191245f4f00b5a9f0016a5c5ae` (parent `cc4dde3`) |
| HEAD | Commit kế tiếp chỉ ghi SHA vào tài liệu này |

## 4. File được port (so với `main`)

Rules và server:
- `firestore.rules` — `students`, `reports`, `classes`, `studentFeedbackIndex`, `projectCodeSubmissions` (+`files`), `knowledgeReportStudentSummaries`, `knowledgeReportReceipts`, `quizAttemptReceipts`, `studentQuizLatest`, `practiceQuizSubmissions`, `classStudentStates`: đọc về Admin-only. `students`/`reports` ghi về Admin-only (học sinh ghi qua function). `projectCodeSubmissions` delete về Admin-only. Rules Showdown, Spy, mini-game giữ nguyên như `main`.
- Function mới: `netlify/functions/class-context.js`, `student-workspace.js`, `student-action.js`, `_lib/studentCommands.js`.
- Function sửa: `_lib/classRoster.js`, `drive-complete-submission.js` (replay chỉ trả `{ ok, replay }`), `drive-list-my-submissions.js` (403).

Client:
- `src/lib/studentPortalDto.js` (mới) — DTO lớp theo allowlist; DTO workspace chỉ `{ id, fullName }`.
- `src/lib/studentDeviceReceipts.js` (mới) — biên lai trên máy chỉ `kind`, `at`, `lessonKey`, `summary`.
- `src/services/studentGate.service.js`, `students.service.js`, `reports.service.js` — thao tác học sinh đi qua `student-action`.
- `src/features/student-portal/hooks/useStudentClassRoster.js` — lớp qua `class-context`, roster qua `class-roster`, workspace qua `student-workspace` (chỉ merge key allowlist).
- `src/config/firebase.js` — nối emulator chỉ khi `import.meta.env.DEV` và có biến `VITE_*_EMULATOR_HOST`.
- `src/pages/student/`: `StudentPortal.jsx`, `FinalProjectStudentView.jsx`, `ProgressReportView.jsx`, `ProgressReportHistory.jsx`, `ProjectNameSetup.jsx`, `ProjectProductLinks.jsx`, `ProjectExtrasPanel.jsx`, `DriveSubmitPage.jsx`, `SessionCodeUpload.jsx`, `LessonsView.jsx`.
- Xóa `src/pages/student/ProductWaterfallPanel.jsx`: trên `main` không được import ở đâu, và đọc `student.currentStage` (Admin-only). Không đổi hành vi.

Test, probe, harness:
- Mới: `firestore-rules/privacy-gate1.test.js`, `netlify/functions/student-workspace.test.js`, `student-action.test.js`, `drive-complete-submission.test.js`, `src/lib/studentPortalDto.test.js`, `studentDeviceReceipts.test.js`, `src/pages/student/ProgressReportHistory.test.js`, `studentPrivacyBoundary.test.js`, `scripts/security/gate1-api-probe.mjs`, `scripts/security/gate1-browser-smoke.mjs`, `firebase.gate1-smoke.json`.
- Sửa: `firestore-rules/student-flows.test.js`, `src/services/firestoreWriteShapes.test.js`, `src/pages/student/StudentPortal.roster.test.js`, `StudentPhaseHome.test.js`, `FinalProjectStudentView.test.js`, `ProgressReportView.test.js`.
- `package.json` — chỉ thêm script `probe:gate1`, `smoke:gate1`. Không đổi dependency, `package-lock.json` không đổi.

## 5. Phần loại khỏi scope và chỉnh riêng cho nền `main`

Loại hoàn toàn:
- Commit `2075f1b`: toàn bộ file Showdown liệt kê trong prompt (pages, services, hooks, lib, data, components, `scripts/build_showdown_matrix.py`, `showdown_matrix_new.txt`), `CodeEditor.jsx`, `CodeQuestionPanel.jsx`, `App.jsx`, `config/features.js` (Spy vẫn bật như `main`), `useStudentGameEntry.js`, `MiniGames.jsx`, `adminGames.js`, `StudentGameJoinNotice.jsx`, việc bỏ 3 dependency trong `package.json`/`package-lock.json`.
- Docs V0.1/V0.2 và `GATE1_HANDOFF.md` của source; tài liệu này thay thế cho branch clean.

Chỉnh riêng (không có trên source, vì source đã gỡ Showdown và tắt Spy):
1. `firestore.rules`: patch của `92db997` khóa `showdownSessions` (+`participants`, `responses`). Đã trả về đúng rules của `main`. `git diff origin/main -- firestore.rules` không còn dòng Showdown/Spy.
2. `firestore-rules/privacy-gate1.test.js`: bỏ 3 doc Showdown khỏi danh sách Admin-only để test khớp rules `main`.
3. `src/pages/student/studentPrivacyBoundary.test.js`: thêm `showdown.service.js` vào nhóm module mini-game được phép (giống `spy.service.js` trên source). `ShowdownStudentView` vẫn nằm sau cờ `FEATURE_CODING_SHOWDOWN_ENABLED = false` như `main`.
4. `src/lib/studentPortalDto.js`: DTO lớp công khai thêm `activeSpySessionId`, `activeShowdownSessionId` (con trỏ cấp lớp, không phải dữ liệu cá nhân). Không có hai field này thì `classes` Admin-only làm mất banner "Tham gia" Spy đang bật trên `main`. Có unit test.
5. Browser smoke: thêm phòng Spy giả và kiểm tra banner + vào game; phần Admin chạy trong browser context riêng (xem mục 10); ghi lỗi console khi có check FAIL; `SMOKE_VERBOSE=1` in log Vite.
6. API probe: thêm 2 probe tham số giả (`reportId`/`projectId`/`fileId` trên `student-workspace`; `role`/`fields`/`studentId` trên `class-context`).

## 6. Compare `main...cursor/v0-2-security-remediation-clean`

- 45 file: 18 thêm (gồm tài liệu này), 26 sửa, 1 xóa (`ProductWaterfallPanel.jsx`).
- `git diff --name-status origin/main...HEAD | grep -i showdown`: **rỗng**. Lọc thêm `minigame|mini-game|spy|CodeEditor|CodeQuestion`: rỗng.
- Không có secret (quét `AIza…`, private key, `ghp_`, `sk-`), không có dữ liệu học sinh thật (fixture giả, project `demo-*`), không đổi dependency, không có file xóa ngoài scope.

## 7. Authorization matrix

Học sinh không có tài khoản; "student session" là khách đã chọn tên (không phải danh tính tin cậy) hoặc token có claim `studentId`.

| Dữ liệu | Guest | Student session | Admin | Cơ chế |
| --- | --- | --- | --- | --- |
| Tiến độ, giai đoạn, trạng thái, %, mục tiêu (`students`) | Từ chối | Từ chối (kể cả của mình) | Đọc | Rules + DTO không có field |
| Báo cáo, lịch sử báo cáo (`reports`) | Từ chối | Từ chối | Đọc | Rules; UI chỉ hiện biên lai trên máy |
| Dự án cá nhân: tên, mô tả, chủ đề, tính năng, link | Từ chối | Từ chối | Đọc | Rules + DTO `{ id, fullName }` |
| Trạng thái đề xuất (chưa gửi / chờ / duyệt / từ chối) | Từ chối | Từ chối | Đọc | Rules; không có field/cờ suy ra; `student-action` trả cùng phản hồi; UI giống hệt nhau |
| Ghi chú Admin (`projectNameReviewNote`) | Từ chối | Từ chối | Đọc | Rules |
| Bài nộp: `submissions`, upload sessions, code + `files` | Từ chối | Từ chối | Đọc | Rules; replay không echo metadata |
| Analytics theo học sinh: feedback, quiz, summaries, receipts, class states | Từ chối | Từ chối | Đọc | Rules |
| Lớp (`classes`) | Từ chối | Từ chối | Đọc | Rules; DTO công khai qua `class-context` |
| Mã lớp, roster `{ id, fullName }` | Cho phép | Cho phép | — | `class-resolve`, `class-roster` |
| Bài giảng, chương trình active, ngân hàng câu hỏi public | Cho phép | Cho phép | Đọc/ghi | Rules |
| Gửi đề xuất / báo cáo / link / nộp file | Qua function, kiểm tên | Như guest | — | `student-action`, Drive functions |
| Mini-game Spy, Coding Showdown | Như `main` | Như `main` | Như `main` | Ngoài scope Gate 1, giữ nguyên rules `main` |

## 8. Firestore Rules evidence

`npm run test:rules`: **PASS** — 3 file, 68/68 (gồm toàn bộ test rules hiện có của `main` đã cập nhật theo luồng function).

`firestore-rules/privacy-gate1.test.js`, đối chiếu yêu cầu 7.1:

| Yêu cầu | Ca test | Kết quả |
| --- | --- | --- |
| 1. Guest đọc progress | 1 | Từ chối |
| 2. Student đọc progress của mình | 2 | Từ chối |
| 3. Student đọc progress học sinh khác | 3 | Từ chối |
| 4. Student đọc report | 4 | Từ chối (doc + query) |
| 5. Student đọc project detail / code | 5 | Từ chối (doc, file, subcollection) |
| 6. Student đọc ghi chú Admin | 6 | Từ chối |
| 7. Student đọc metadata bài nộp | 7 | Từ chối |
| 8. Query collection / collection group theo identifier | 10, 11 | Từ chối (9 collection, `collectionGroup('files')`, `collectionGroup('participants')`, query theo `projectNameStatus`/`projectName`) |
| 9. Claim giả `admin: true` không có Admin record | 10, 11 | Từ chối |
| 10. Admin đọc dữ liệu cần thiết | 8, 11 | Cho phép |
| 11. Bài giảng, chương trình public | 9 | Cho phép |
| 12. Rules test hiện hành của `main` | `student-flows.test.js`, `privacy-gate1.test.js` | PASS |

## 9. API / direct URL evidence

`npm run probe:gate1` — handler Netlify thật qua HTTP local, rules nạp vào Firestore emulator, dữ liệu giả, project `demo-hungtran-gate1`; script từ chối chạy nếu emulator không local. Kết quả: **52/52 PASS**.

| Probe | HTTP |
| --- | --- |
| Không session: `student-workspace` không body | 404 |
| Student hợp lệ | 200, chỉ `id`, `fullName` |
| IDOR: học sinh lớp khác | 403 |
| Tham số giả `role`, `fields` | 200, chỉ `id`, `fullName` |
| Tham số giả `reportId`, `projectId`, `fileId` | 200, chỉ `id`, `fullName`, không echo giá trị |
| `class-context` với `role`, `fields`, `studentId` | 200, chỉ DTO lớp, không `studentAccessCode` |
| GET vào endpoint POST | 405 |
| `student-workspace` 5 trạng thái đề xuất | 200, 1 dạng phản hồi, không `projectStep`/`canSubmit`/`approved`/`pending`/`rejected` |
| `submit-proposal`, `submit-report` 5 trạng thái | 200, 1 dạng phản hồi mỗi loại |
| Dữ liệu sau gửi lại | Tên đã duyệt và legacy không đổi; học sinh mới thành `pending` |
| `student-action` sai tên | 403 |
| File: `drive-list-my-submissions` | 403 |
| File: replay với `driveFileId` của người khác | 200 `{ ok, replay }`, không metadata |
| Endpoint Admin không token | 401 |
| REST doc `students/*`, `reports/*`, `submissions/*`, `classes/*` — guest, student token, claim giả | 403 |
| REST query `reports`/`students` theo `studentId`, `classId`, `projectNameStatus` — 3 vai | 403 |
| Public `curriculumPrograms/*` guest | 200 |
| Admin REST 4 doc riêng, `students/a` đủ field; query theo `projectNameStatus` | 200 |

## 10. Browser smoke evidence

`npm run smoke:gate1` — Firestore + Auth emulator qua `firebase.gate1-smoke.json` (không sửa `firebase.json`), dữ liệu giả, Vite dev nối emulator, Edge headless qua CDP, không thêm dependency. Ảnh lưu `%TEMP%\hungtran-gate1-clean-smoke` (không commit). Kết quả: **26/26 PASS**.

| Kiểm tra | Kết quả |
| --- | --- |
| Nhập mã lớp → roster không cần đăng nhập; roster không có dữ liệu riêng | PASS |
| Chọn tên → trang chủ (buổi 3/14); không %, báo cáo, tên dự án, link, trạng thái | PASS |
| Banner "Truy tìm gián điệp đang diễn ra" vẫn hiện; bấm "Tham gia" mở view Spy (`?spy=`) | PASS |
| Bài học public hiển thị; không dữ liệu riêng | PASS |
| Trang dự án 3 fixture (đã duyệt / chờ / chưa gửi): text giống hệt nhau, có form đề xuất + báo cáo | PASS |
| Gửi đề xuất qua UI: học sinh mới và đã duyệt cùng phản hồi; tên đã duyệt giữ nguyên; học sinh mới `pending` | PASS |
| 40 phản hồi function: không dữ liệu riêng/trạng thái; workspace chỉ `fullName,id` | PASS |
| Direct URL từ trình duyệt: REST `students/*`, `reports/*`, `classes/*`, 2 query `students` | 403 cả 6 |
| GET `student-workspace?...` | `{"error":"Chỉ hỗ trợ POST."}` |
| `/admin/students` khi chưa đăng nhập | Về trang đăng nhập |
| Admin → Học sinh: thấy tên dự án, trạng thái duyệt, %, đề xuất mới | PASS |
| Admin → Báo cáo & nộp bài: thấy dữ liệu báo cáo | PASS |

Ghi chú harness: khi Admin chạy chung profile với các trang học sinh, trang Báo cáo treo ở "Đang tải danh sách lớp..." (tái hiện 7/7 lần khi có phòng Spy giả; PASS khi bỏ con trỏ Spy). Chẩn đoán trong trang: REST tới emulator trả ngay, Auth token có, nhưng mọi lệnh đọc SDK (kể cả `curriculumPrograms` public) treo, kèm hàng loạt request `Listen/channel` của Firestore emulator chưa đóng. Emulator chạy HTTP/1.1 nên một profile trình duyệt bị nghẽn kết nối Listen. Production dùng HTTP/2 và Admin dùng máy riêng, nên harness cho Admin một browser context riêng. Đây là giới hạn môi trường test, không phải hồi quy của app; không có lỗi console.

## 11. Regression

| Lệnh | Kết quả |
| --- | --- |
| `npm run test:rules` | PASS — 68/68 |
| `npm test -- --run` | PASS — 79 file, 432/432 (env Firebase giả `demo-*`, worktree không có `.env`) |
| `npm run build` | PASS; `dist` không chứa `VITE_*_EMULATOR_HOST`, `127.0.0.1:8085`; chuỗi `connectFirestoreEmulator` duy nhất là thông báo nội bộ của Firebase SDK (có sẵn trên `main`) |
| `npm run test:migration` | PASS — 40/40 |
| `npm run lint` | PASS — 0 lỗi, 829 warning. Không hồi quy: 24 file JS/JSX bị sửa giảm 125 → 122 warning; file mới 0 warning (số tổng cao hơn source vì `main` còn code Showdown) |
| `npm run probe:gate1` | PASS — 52/52 |
| `npm run smoke:gate1` | PASS — 26/26 |
| `git diff --check` | PASS |
| Audit dependency | NOT RUN — không đổi dependency |

Đối chứng âm đã chạy trên source (ghi trong handoff source): probe trên `92db997` 45/50 và smoke trên `92db997` FAIL đúng chỗ R1; rules test trên rules candidate FAIL ca 5, 7b. Không chạy lại trên `main` vì `main` chưa có function và DTO mà probe/smoke gọi tới.

## 12. W1 / W2 — OWNER ACCEPTANCE REQUIRED

Chưa có quyết định Owner được ghi nhận. Hành vi trên `main` khác branch clean:

| | `main` hiện tại | Branch clean |
| --- | --- | --- |
| W1 — Gửi đề xuất | Rules chỉ cho gửi khi trạng thái trống hoặc `rejected`. Học sinh chờ duyệt thấy banner "đang chờ", học sinh đã duyệt không thấy form. | Mọi học sinh thấy cùng form. Đã duyệt / legacy: phản hồi "đã gửi", server không ghi (tên duyệt giữ nguyên). Chờ duyệt: đề xuất mới thay đề xuất đang chờ (**mới so với `main`**). Từ chối / chưa gửi: thành `pending` (như `main`). |
| W2 — Báo cáo tiến độ | Form chỉ mở khi tên dự án đã duyệt (`isProjectNameApproved`). | Form mở cho mọi học sinh khi lớp ở giai đoạn sản phẩm cuối khóa; server nhận báo cáo không cần tên duyệt. Báo cáo vẫn Admin-only. |

Thêm một thay đổi hành vi cần Owner biết (W3): con trỏ phòng Spy đến cổng học sinh qua `class-context`, làm mới mỗi 30 giây và khi tab được mở lại, thay vì realtime như `main`. Banner "Tham gia" có thể hiện trễ tối đa ~30 giây. Học sinh vẫn vào ngay được qua link/QR có `?spy=`.

## 13. Rủi ro còn lại

- **R2:** Biên lai trên máy (buổi + giờ gửi) thấy được khi dùng chung máy và chọn cùng tên. Không có tên file, tiến độ, nội dung, trạng thái duyệt.
- **R3 (UX):** Học sinh không thấy tên dự án, %, link đã lưu, kết quả duyệt; hệ quả trực tiếp của Option A.
- **R4:** Replay trả 200 cho `driveFileId` đã tồn tại (oracle ID); ID không đoán được, không lộ metadata.
- **R5:** Rules mới chưa deploy. Production vẫn chạy rules cũ tới khi Owner deploy functions + client rồi rules.
- **R6 (thấp):** Nhánh gửi lại đề xuất của học sinh đã duyệt không ghi Firestore nên có thể nhanh hơn vài chục ms; cần đo lặp và biết đúng tên; rate limit 40 lần/IP.
- **R7:** Rules Showdown và Spy giữ nguyên `main` theo yêu cầu: guest trong lớp đang mở vẫn đọc được `showdownSessions/*/participants` (tên, điểm) và một phần `spySessions/*`. Showdown đang tắt cờ; Spy đang bật. Thuộc Gate 2/V0.3.
- **R8:** Luồng phản hồi kiến thức và upload code (cờ tắt) đọc collection nay Admin-only; bật lại cờ sẽ bị permission-denied tới khi chuyển sang function. Test ranh giới khóa hai cờ ở `false`.

## 14. Rollback

- Code: revert commit Gate 1 clean (một commit code + một commit ghi SHA). Không migration, không đổi dữ liệu.
- Rules (khi đã deploy): deploy lại `firestore.rules` của `cc4dde3`. Rollout khuyến nghị: functions + client trước, rules sau; rollback theo thứ tự ngược lại.
- Dữ liệu: không đổi nên không cần khôi phục.

## 15. Kết luận và xác nhận

| Gate | Trạng thái |
| --- | --- |
| Branch tạo trực tiếp từ `origin/main` đã xác minh | PASS |
| Không có diff Showdown / mini-game | PASS |
| Rules | PASS |
| API / direct URL / IDOR / guest | PASS |
| Browser smoke | PASS |
| Unit, build, migration, lint | PASS |
| W1, W2, W3 | OWNER ACCEPTANCE REQUIRED |
| Production change | Không có |

**Gate 1 clean branch: PASS về kỹ thuật, chờ Owner chấp nhận W1/W2/W3.** Chưa phải Production Ready.

Chưa tạo Pull Request, chưa merge, chưa push `main`, chưa deploy production, chưa đổi rules/dữ liệu/secret production, chưa chạy migration thật. Chưa bắt đầu Gate 2.
