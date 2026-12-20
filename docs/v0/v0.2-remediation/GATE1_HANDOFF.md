# V0.2 Security Remediation — Gate 1 (Privacy) Handoff

Ngày: 2026-12-20. Phạm vi: chỉ Gate 1 theo `hungtranpm_V0.2_Security_Remediation_Agent_Prompt_V0.2.md` (Option A). Chưa làm Gate 2.

## 1. Baseline

| Mục | Giá trị |
| --- | --- |
| Candidate V0.2 thực tế | `644297820636c7d083ab3533ca1d88714dd833e9` (`6442978`) |
| Candidate tham chiếu trong spec | `a1649efec2663f32b5e6afe87126007f39af539f`; `6442978` chỉ thêm một dòng ghi SHA vào docs |
| Main | Không đụng tới |
| Worktree | `D:\Code\Project\VibeCoding\hungtran-pm-gate1` (tách khỏi worktree V0.2.1 đang dở) |

## 2. Branch

`cursor/v0-2-security-remediation-gate1` tạo từ `6442978`. Prompt của Owner ghi `cursor/v0-2-security-remediation`; dùng tên trong spec. Commit Gate 1 nằm ngay trên `6442978`.

## 3. Findings trước khi sửa

| ID | Mức | Bề mặt | Phát hiện |
| --- | --- | --- | --- |
| G1-01 | High | `student-workspace` → `toPublicWorkspaceDto` | Trả `projectName`, `projectNameSubmission`, `projectNameStatus`, `currentProgressPercent`, `currentStage`, `currentStatus` cho bất kỳ ai có `classCode` + `studentId` (roster công khai). Probe candidate: rò `DuAnBiMat`, `currentProgressPercent`. |
| G1-02 | High | Firestore rules | Khách đọc được theo từng học sinh: `projectCodeSubmissions` (+`files` nội dung code), `knowledgeReportStudentSummaries` (get/list), `knowledgeReportReceipts`, `studentFeedbackIndex`, `quizAttemptReceipts`, `studentQuizLatest`, `practiceQuizSubmissions`, `classStudentStates`, `showdownSessions/*` (participants, responses). Rules test mới chạy trên rules candidate: ca 5 và 7b FAIL. |
| G1-03 | Medium | `projectCodeSubmissions` delete | Khách xóa được bài nộp code (cùng predicate với read). |
| G1-04 | Medium | `drive-complete-submission` replay | Chỉ cần `driveFileId` (không cần session) là nhận lại `submissionId`, `storedFileName`, `originalFileName`, `attempt` của bài nộp. Probe candidate: rò `WEB1_NanNhan`, `bai-nan-nhan`. |
| G1-05 | High | UI học sinh | `ProgressReportHistory` đọc thẳng `reports` (`subscribeReportsByStudent`, `listReportsByStudent`, `getReport`). Trang chủ, header, `FinalProjectStudentView`, `ProgressReportView`, `ProjectNameSetup` render tên dự án, %, giai đoạn, trạng thái, đề xuất bị từ chối, link đã lưu. |
| G1-06 | Medium | Biên lai trên máy (localStorage) | Biên lai nộp file lưu tên file + lần nộp; máy dùng chung trong lớp nên học sinh khác chọn tên là thấy. |

## 4. File đã thay đổi

Server và rules:
- `firestore.rules` — 9 collection chuyển read về Admin-only; `projectCodeSubmissions` delete về Admin-only. Không mở thêm quyền nào.
- `src/lib/studentPortalDto.js` — DTO workspace còn `id`, `fullName`, `projectStep`, ba cờ `canSubmit*`; thêm `pickWorkspaceDto` và helper bước dự án.
- `netlify/functions/drive-complete-submission.js` — replay trả `{ ok, replay }`.

Client:
- `src/features/student-portal/hooks/useStudentClassRoster.js` — chỉ merge key trong allowlist.
- `src/lib/studentDeviceReceipts.js` — biên lai chỉ giữ `kind`, `at`, `lessonKey`, `summary`; lọc cả biên lai cũ khi đọc; phát sự kiện cập nhật.
- `src/pages/student/StudentPortal.jsx`, `FinalProjectStudentView.jsx`, `ProgressReportView.jsx`, `ProgressReportHistory.jsx`, `ProjectNameSetup.jsx`, `ProjectProductLinks.jsx`, `ProjectExtrasPanel.jsx`, `DriveSubmitPage.jsx`, `SessionCodeUpload.jsx`.
- Xóa `src/pages/student/ProductWaterfallPanel.jsx` (không được import ở đâu, đọc `student.currentStage`).

Test và evidence:
- Mới: `firestore-rules/privacy-gate1.test.js`, `netlify/functions/student-workspace.test.js`, `netlify/functions/drive-complete-submission.test.js`, `src/lib/studentDeviceReceipts.test.js`, `src/pages/student/ProgressReportHistory.test.js`, `src/pages/student/studentPrivacyBoundary.test.js`, `scripts/security/gate1-api-probe.mjs`.
- Sửa: `firestore-rules/student-flows.test.js` (đọc `studentQuizLatest` giờ phải bị từ chối), `src/lib/studentPortalDto.test.js`, `StudentPhaseHome.test.js`, `FinalProjectStudentView.test.js`, `ProgressReportView.test.js`.

## 5. Authorization matrix sau remediation

Học sinh không có tài khoản; "student session" = khách đã chọn tên (không phải danh tính tin cậy) hoặc token có claim `studentId`.

| Dữ liệu | Guest | Student session | Admin | Cơ chế |
| --- | --- | --- | --- | --- |
| Tiến độ, trạng thái, giai đoạn, % (`students`) | Từ chối | Từ chối (kể cả của mình) | Đọc | Rules + DTO không có field |
| Báo cáo, lịch sử báo cáo (`reports`) | Từ chối | Từ chối | Đọc | Rules; UI chỉ hiện biên lai trên máy (buổi + giờ) |
| Dự án cá nhân: tên, mô tả, link, metadata | Từ chối | Từ chối | Đọc | Rules + DTO chỉ còn `projectStep` thô |
| Ghi chú riêng của Admin (`projectNameReviewNote`) | Từ chối | Từ chối | Đọc | Rules; trạng thái bị từ chối gộp vào `propose` |
| File/metadata bài nộp (`submissions`, upload sessions, code) | Từ chối | Từ chối | Đọc | Rules + replay không echo metadata |
| Lịch sử học tập/analytics (feedback, quiz, summaries, class states, showdown) | Từ chối | Từ chối | Đọc | Rules |
| Lớp (`classes`) | Từ chối | Từ chối | Đọc | Rules; DTO công khai qua `class-context` |
| Nhập mã lớp, roster `{id, fullName}` | Cho phép | Cho phép | — | `class-resolve`, `class-roster` |
| Bài giảng, chương trình active, ngân hàng câu hỏi public | Cho phép | Cho phép | Đọc/ghi | Rules |
| Gửi đề xuất / báo cáo / link / nộp file | Ghi qua function, có kiểm tên | Như guest | — | `student-action`, Drive functions (giữ nguyên) |

`projectStep` (`propose`/`pending`/`approved`) và các cờ `canSubmit*` vẫn trả cho bất kỳ ai có `classCode` + `studentId`. Đây là tối thiểu để giữ workflow (chọn form đề xuất, chờ duyệt, hay báo cáo), không chứa tên, nội dung, tiến độ hay ghi chú. Xem rủi ro R1.

## 6. Firestore Rules evidence

- `npm run test:rules`: **PASS** — 3 file, 67/67 test (gồm 11 test Gate 1 mới).
- Ma trận 1–10 trong `firestore-rules/privacy-gate1.test.js`: guest, student session (token `studentId`), user đăng nhập không phải admin, claims giả mạo (`admin: true`, email lạ) đều bị từ chối trên doc, query, subcollection và collection group; admin đọc được tất cả; bài giảng/chương trình active vẫn đọc được.
- Đối chứng âm: cùng file test chạy với rules candidate (`RULES_FILE=<rules của 6442978>`) → **2 FAIL / 9 pass** (ca 5 code submission, ca 7b analytics), chứng minh test bắt đúng lỗ hổng.

## 7. API / direct URL / file evidence

`firebase emulators:exec --only firestore "node scripts/security/gate1-api-probe.mjs"` — HTTP server thật cho các handler Netlify, rules mới nạp vào emulator, dữ liệu giả, project `demo-hungtran-gate1`. Script từ chối chạy nếu không trỏ emulator local.

Kết quả branch: **38/38 PASS**, không probe nào lộ chuỗi bí mật đã seed.

| Probe | HTTP thực tế |
| --- | --- |
| `student-workspace` không có session/body | 404 |
| `student-workspace` học sinh hợp lệ | 200, chỉ allowlist |
| IDOR: `WEB1` + học sinh của `WEB2` | 403 |
| Tham số giả (`role`, `fields`) | 200, chỉ allowlist |
| GET kèm query string | 405 |
| `student-action` sai tên (giả danh) | 403 |
| `drive-list-my-submissions` | 403 |
| Replay `drive-complete-submission` với `driveFileId` của người khác | 200 `{ok, replay}`, không metadata |
| `class-access-audit` không token admin | 401 |
| Endpoint không tồn tại | 404 |
| REST `students/a`, `students/b`, `reports/*`, `submissions/*`, `classes/*` — guest / student token / claims giả | 403 (15/15) |
| Query `reports where studentId`, `students where classId` — 3 vai trên | 403 (6/6) |
| REST `curriculumPrograms/web` guest | 200 |
| REST 4 doc riêng với token admin | 200 (4/4) |

Đối chứng âm (code + rules candidate, cùng script): **35/38** — FAIL đúng ở workspace hợp lệ, workspace có tham số giả (rò `DuAnBiMat`, `currentProgressPercent`) và replay (rò `WEB1_NanNhan`, `bai-nan-nhan`).

Route UI bị gọi trực tiếp: các route học sinh chỉ lấy dữ liệu qua ba endpoint trên và Firestore curriculum; đã có test tĩnh `studentPrivacyBoundary.test.js` chặn import service đọc dữ liệu Admin và chặn đọc field Admin-only từ `student`.

## 8. Lệnh kiểm tra

| Lệnh | Kết quả |
| --- | --- |
| `npm run lint` | PASS — 0 lỗi, 712 warning (candidate: 0 lỗi, 727 warning) |
| `npm run build` | PASS |
| `npm test -- --run` | PASS — 77 file, 417/417 (cần env Firebase giả, xem ghi chú) |
| `npm run test:migration` | PASS — 40/40 |
| `npm run test:rules` | PASS — 67/67 |
| Đối chứng âm rules (rules candidate) | Đạt mục đích — 2 FAIL đúng chỗ |
| `gate1-api-probe.mjs` (branch) | PASS — 38/38 |
| `gate1-api-probe.mjs` (candidate) | Đạt mục đích — 35/38, 3 rò rỉ |
| `git diff --check` | PASS |
| Browser smoke Student Portal | NOT RUN — branch này không có harness emulator cho client (harness nằm trong worktree V0.2.1 chưa commit) |
| `npm run audit:security:gate` | NOT RUN — không đổi dependency |

Ghi chú: worktree không có `.env`. Không có biến `VITE_FIREBASE_*`, 6 suite (AppShell, dashboardOpsCacheKey, ProjectProductLinks, StudentPhaseHome, StudentPortal.roster, ClassCompletionRoster) lỗi lúc import với `auth/invalid-api-key`. Đây là lỗi môi trường. Kết quả 417/417 chạy với giá trị giả cho project `demo-hungtran`, không dùng secret thật.

## 9. Chưa làm và lý do

- Không thêm đăng nhập/PIN/OTP, không đổi schema, không migration, không đổi mini-game.
- Spy (`spySessions/*`) vẫn mở một phần quyền đọc cho guest trong lớp mở (session, list votes/taskProgress, get participant có điều kiện). Cờ đang tắt, rules test riêng giữ nguyên; đổi rules Spy là đổi state machine mini-game → để Gate 2/V0.3.
- Các luồng phản hồi kiến thức và upload code (cờ tắt) vẫn đọc collection nay đã Admin-only. Bật lại cờ sẽ bị permission-denied cho tới khi chuyển đọc sang function. Test ranh giới khóa hai cờ ở `false`.
- Ghi `projectCodeSubmissions/*/files` (create/delete) vẫn theo predicate cũ; cờ tắt, thuộc Gate 2.
- `student-workspace` không kiểm `studentName` (khác `student-action`). Roster công khai nên kiểm tên không thêm bảo vệ thật; payload giờ chỉ có bước thô.

## 10. Rủi ro còn lại

- **R1 (cần Owner quyết):** `projectStep` + cờ `canSubmit*` cho biết đề xuất của một học sinh đang chưa gửi/bị từ chối, chờ duyệt hay đã duyệt. Không có tên, nội dung, tiến độ, ghi chú. Nếu Owner coi trạng thái duyệt là Admin-only, phương án là bỏ `projectStep` và để học sinh luôn thấy form đề xuất; khi đó `student-action` trả lỗi "đã có đề xuất" — đổi workflow, cần duyệt.
- **R2:** Biên lai trên máy (buổi + giờ gửi) vẫn thấy được bởi người dùng chung máy chọn cùng tên. Không còn tên file, tiến độ hay nội dung.
- **R3 (UX):** Học sinh không còn thấy tên dự án, %, link đã lưu, lý do từ chối; form báo cáo không điền sẵn tiến độ/giai đoạn lần trước. Đây là hệ quả trực tiếp của Option A.
- **R4:** Probe replay vẫn trả 200 cho `driveFileId` đã tồn tại → xác nhận được một ID là bài nộp (oracle). Drive file ID không đoán được; không lộ metadata.
- **R5:** Rules mới chưa deploy. Production vẫn chạy rules cũ cho tới khi Owner deploy rules + functions + client cùng lúc.

## 11. Rollback

- Code: revert commit Gate 1 trên branch (một commit, không migration, không đổi dữ liệu).
- Rules (khi đã deploy): deploy lại `firestore.rules` của `6442978`. Thứ tự rollout khuyến nghị: functions + client trước, rules sau; rollback ngược lại.
- Dữ liệu: không có thay đổi dữ liệu nên không cần khôi phục. Biên lai cũ trên máy vẫn đọc được (chỉ bị lọc field).

## 12. Kết luận Gate 1

**PARTIAL.** Mọi tiêu chí bảo mật có evidence thực tế (rules, API, direct URL, file route, IDOR, guest, admin, kèm đối chứng âm). Hai mục còn mở: browser smoke Student Portal chưa chạy trên branch này, và quyết định R1 về `projectStep` cần Owner. Khi hai mục này được chấp nhận, đề xuất nâng thành PASS.

## 13. Xác nhận

Chưa merge, chưa push `main`, chưa deploy production, chưa đổi rules/dữ liệu/secret production, chưa chạy migration. Chưa bắt đầu Gate 2.
