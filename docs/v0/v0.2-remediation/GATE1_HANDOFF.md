# V0.2 Security Remediation — Gate 1 (Privacy) Handoff

Ngày: 2026-12-20. Phạm vi: chỉ Gate 1 theo `hungtranpm_V0.2_Security_Remediation_Agent_Prompt_V0.2.md` (Option A). Chưa làm Gate 2.

## 1. Baseline

| Mục | Giá trị |
| --- | --- |
| Candidate V0.2 thực tế | `644297820636c7d083ab3533ca1d88714dd833e9` (`6442978`) |
| Candidate tham chiếu trong spec | `a1649efec2663f32b5e6afe87126007f39af539f`; `6442978` chỉ thêm một dòng ghi SHA vào docs |
| Main | Không đụng tới |
| Worktree | `D:\Code\Project\VibeCoding\hungtran-pm-gate1` (tách khỏi worktree V0.2.1 đang dở) |

## 2. Branch và commit

`cursor/v0-2-security-remediation-gate1` tạo từ `6442978`. Prompt của Owner ghi `cursor/v0-2-security-remediation`; dùng tên trong spec.

| Commit | Nội dung |
| --- | --- |
| `92db997` | Gate 1 vòng 1: DTO, rules, replay, UI, test, API probe |
| Commit kế tiếp (HEAD của branch) | Đóng R1: bỏ `projectStep` và cờ `canSubmit*`, phản hồi `student-action` đồng nhất, browser smoke harness |

## 3. Findings trước khi sửa

| ID | Mức | Bề mặt | Phát hiện |
| --- | --- | --- | --- |
| G1-01 | High | `student-workspace` → `toPublicWorkspaceDto` | Trả `projectName`, `projectNameSubmission`, `projectNameStatus`, `currentProgressPercent`, `currentStage`, `currentStatus` cho bất kỳ ai có `classCode` + `studentId` (roster công khai). Probe candidate: rò `DuAnBiMat`, `currentProgressPercent`. |
| G1-02 | High | Firestore rules | Khách đọc được theo từng học sinh: `projectCodeSubmissions` (+`files` nội dung code), `knowledgeReportStudentSummaries` (get/list), `knowledgeReportReceipts`, `studentFeedbackIndex`, `quizAttemptReceipts`, `studentQuizLatest`, `practiceQuizSubmissions`, `classStudentStates`, `showdownSessions/*` (participants, responses). Rules test mới chạy trên rules candidate: ca 5 và 7b FAIL. |
| G1-03 | Medium | `projectCodeSubmissions` delete | Khách xóa được bài nộp code (cùng predicate với read). |
| G1-04 | Medium | `drive-complete-submission` replay | Chỉ cần `driveFileId` (không cần session) là nhận lại `submissionId`, `storedFileName`, `originalFileName`, `attempt`. Probe candidate: rò `WEB1_NanNhan`, `bai-nan-nhan`. |
| G1-05 | High | UI học sinh | `ProgressReportHistory` đọc thẳng `reports`. Trang chủ, header, `FinalProjectStudentView`, `ProgressReportView`, `ProjectNameSetup` render tên dự án, %, giai đoạn, trạng thái, đề xuất bị từ chối, link đã lưu. |
| G1-06 | Medium | Biên lai trên máy (localStorage) | Biên lai nộp file lưu tên file + lần nộp; máy dùng chung trong lớp nên học sinh khác chọn tên là thấy. |
| G1-07 (R1 cũ) | Medium | `student-workspace`, `student-action`, UI | Sau vòng 1, `projectStep` + `canSubmitProposal/Report/Files` vẫn cho biết đề xuất của từng học sinh chưa gửi, chờ duyệt hay đã duyệt. `student-action` trả 403 "Không thể gửi đề xuất lúc này" cho học sinh chờ/đã duyệt và 403 "Tên dự án chưa được duyệt" khi báo cáo, nên suy ra được trạng thái qua phản hồi. UI hiện badge "Đã duyệt/Chờ duyệt/Chưa gửi". |

## 4. File đã thay đổi (cả hai commit, so với `6442978`)

Server và rules:
- `firestore.rules` — 9 collection chuyển read về Admin-only; `projectCodeSubmissions` delete về Admin-only. Không mở thêm quyền nào.
- `src/lib/studentPortalDto.js` — DTO workspace chỉ còn `{ id, fullName }`; `WORKSPACE_KEYS` và `pickWorkspaceDto` lọc theo đó. Bỏ `projectStepOf`, `PROJECT_STEPS`, `workspaceCapabilities` và mọi helper suy ra bước dự án.
- `netlify/functions/student-workspace.js` — trả DTO không phụ thuộc trạng thái lớp/dự án.
- `netlify/functions/_lib/studentCommands.js` — `buildProposalWrite`: tên đã duyệt hoặc tên legacy được giữ nguyên (không ghi), các trạng thái khác ghi đề xuất `pending`; không còn nhánh 403 theo trạng thái. `buildProgressReportWrite`: bỏ điều kiện "đã duyệt".
- `netlify/functions/student-action.js` — chỉ ghi khi có patch; phản hồi `submit-proposal` giống nhau cho mọi trạng thái.
- `netlify/functions/drive-complete-submission.js` — replay trả `{ ok, replay }`.

Client:
- `src/config/firebase.js` — nối Firestore/Auth emulator chỉ khi `import.meta.env.DEV` và có `VITE_FIRESTORE_EMULATOR_HOST` / `VITE_AUTH_EMULATOR_HOST`. Bản build production không chứa nhánh này (đã quét `dist/`).
- `src/services/students.service.js` — lưu biên lai `proposal` trên máy sau khi gửi đề xuất.
- `src/features/student-portal/hooks/useStudentClassRoster.js` — chỉ merge key trong allowlist.
- `src/lib/studentDeviceReceipts.js` — biên lai chỉ giữ `kind`, `at`, `lessonKey`, `summary`.
- `src/pages/student/StudentPortal.jsx` — trang chủ bỏ thẻ "Đề xuất dự án"; nhãn dự án cố định; trang dự án luôn hiện form đề xuất khi lớp dùng dự án (theo lớp, không theo học sinh).
- `src/pages/student/ProjectNameSetup.jsx` — form chung cho mọi học sinh, dạng mở/thu gọn; chỉ hiện "Máy này đã gửi đề xuất lúc …" từ biên lai trên máy; bỏ `ProjectNamePendingBanner`.
- `src/pages/student/FinalProjectStudentView.jsx` — bỏ badge duyệt, thay bằng hướng dẫn chung.
- `src/pages/student/ProgressReportView.jsx` — form báo cáo mở theo giai đoạn lớp (`studentUsesProjectWorkspace`), không theo duyệt.
- `src/pages/student/SessionCodeUpload.jsx` — bỏ chặn theo duyệt (cờ đang tắt).
- `src/pages/student/ProgressReportHistory.jsx`, `ProjectProductLinks.jsx`, `ProjectExtrasPanel.jsx`, `DriveSubmitPage.jsx` (vòng 1).
- Xóa `src/pages/student/ProductWaterfallPanel.jsx` (vòng 1; không được import, đọc `student.currentStage`).

Test, probe, harness:
- Mới: `firestore-rules/privacy-gate1.test.js`, `netlify/functions/student-workspace.test.js`, `netlify/functions/student-action.test.js`, `netlify/functions/drive-complete-submission.test.js`, `src/lib/studentDeviceReceipts.test.js`, `src/pages/student/ProgressReportHistory.test.js`, `src/pages/student/studentPrivacyBoundary.test.js`, `scripts/security/gate1-api-probe.mjs`, `scripts/security/gate1-browser-smoke.mjs`, `firebase.gate1-smoke.json`.
- Sửa: `firestore-rules/student-flows.test.js`, `src/lib/studentPortalDto.test.js`, `src/pages/student/StudentPhaseHome.test.js`, `FinalProjectStudentView.test.js`, `ProgressReportView.test.js`.
- `package.json` — thêm script `probe:gate1`, `smoke:gate1` (không thêm dependency).

## 5. Authorization matrix sau remediation

Học sinh không có tài khoản; "student session" = khách đã chọn tên (không phải danh tính tin cậy) hoặc token có claim `studentId`.

| Dữ liệu | Guest | Student session | Admin | Cơ chế |
| --- | --- | --- | --- | --- |
| Tiến độ, trạng thái, giai đoạn, % (`students`) | Từ chối | Từ chối (kể cả của mình) | Đọc | Rules + DTO không có field |
| Báo cáo, lịch sử báo cáo (`reports`) | Từ chối | Từ chối | Đọc | Rules; UI chỉ hiện biên lai trên máy (buổi + giờ) |
| Dự án cá nhân: tên, mô tả, link, metadata | Từ chối | Từ chối | Đọc | Rules + DTO chỉ `{id, fullName}` |
| Trạng thái đề xuất (chưa gửi / chờ / đã duyệt / bị từ chối) | Từ chối | Từ chối | Đọc | Rules; DTO không có field hay cờ suy ra; `student-action` trả cùng phản hồi; UI giống hệt nhau cho mọi trạng thái |
| Ghi chú riêng của Admin (`projectNameReviewNote`) | Từ chối | Từ chối | Đọc | Rules |
| File/metadata bài nộp (`submissions`, upload sessions, code) | Từ chối | Từ chối | Đọc | Rules + replay không echo metadata |
| Lịch sử học tập/analytics (feedback, quiz, summaries, class states, showdown) | Từ chối | Từ chối | Đọc | Rules |
| Lớp (`classes`) | Từ chối | Từ chối | Đọc | Rules; DTO công khai qua `class-context` |
| Nhập mã lớp, roster `{id, fullName}` | Cho phép | Cho phép | — | `class-resolve`, `class-roster` |
| Bài giảng, chương trình active, ngân hàng câu hỏi public | Cho phép | Cho phép | Đọc/ghi | Rules |
| Gửi đề xuất / báo cáo / link / nộp file | Ghi qua function, có kiểm tên | Như guest | — | `student-action`, Drive functions |

Mọi quyết định hiển thị trong cổng học sinh giờ chỉ dựa vào dữ liệu lớp công khai (giai đoạn, chế độ cuối khóa, trạng thái lớp) và biên lai trên chính máy đó.

## 6. Firestore Rules evidence

- `npm run test:rules`: **PASS** — 3 file, 68/68 test.
- `firestore-rules/privacy-gate1.test.js` ca 1–10 và 7b: guest, student session, user đăng nhập không phải admin, claims giả (`admin: true`, email lạ) bị từ chối trên doc, query, subcollection, collection group; admin đọc được tất cả; bài giảng/chương trình active vẫn đọc được.
- Ca 11 (mới): guest, student session, non-admin và token giả `projectStep: 'approved'` không đọc được `students/*` và không query được `students` theo `projectNameStatus` (`==`, `in`), `projectName != ''`, kể cả kèm `classId`; admin đọc được `projectNameStatus` và query được theo field này. Ca 11 là chốt chống hồi quy: `students` đã Admin-only từ candidate, nên ca này cũng pass trên rules cũ.
- Đối chứng âm (vòng 1): cùng file test chạy với rules candidate → 2 FAIL (ca 5 code submission, ca 7b analytics).

## 7. API / direct URL / file evidence

`npm run probe:gate1` — HTTP server thật cho các handler Netlify, rules mới nạp vào emulator, dữ liệu giả, project `demo-hungtran-gate1`. Script từ chối chạy nếu không trỏ emulator local.

Kết quả branch: **50/50 PASS**.

| Probe | HTTP thực tế |
| --- | --- |
| `student-workspace` không có body | 404 |
| `student-workspace` học sinh hợp lệ | 200, chỉ `id`, `fullName` |
| IDOR: `WEB1` + học sinh của `WEB2` | 403 |
| Tham số giả (`role`, `fields`) | 200, chỉ `id`, `fullName` |
| GET kèm query string | 405 |
| `student-workspace` cho 5 học sinh đã duyệt / chờ / bị từ chối / legacy / chưa gửi | 200 cả 5, **1 dạng phản hồi** sau khi bỏ id/tên, không chứa `projectStep`, `canSubmit`, `approved`, `pending`, `rejected` |
| `submit-proposal` cho 5 trạng thái | 200 cả 5, 1 dạng phản hồi |
| `submit-report` cho 5 trạng thái | 200 cả 5, 1 dạng phản hồi |
| Dữ liệu sau gửi lại: tên đã duyệt và tên legacy | Không đổi |
| Dữ liệu sau gửi: học sinh chưa gửi | `projectNameStatus = pending` (Admin thấy) |
| `student-action` sai tên | 403 |
| `drive-list-my-submissions` | 403 |
| Replay `drive-complete-submission` với `driveFileId` người khác | 200 `{ok, replay}`, không metadata |
| `class-access-audit` không token admin | 401 |
| Endpoint không tồn tại | 404 |
| REST `students/a`, `students/b`, `reports/*`, `submissions/*`, `classes/*` — guest / student token / claims giả | 403 |
| Query `reports where studentId`, `students where classId`, `students where projectNameStatus == approved / pending` — 3 vai trên | 403 |
| REST `curriculumPrograms/web` guest | 200 |
| REST 4 doc riêng với token admin; `students/a` có đủ `projectName`, `projectNameStatus`, `currentProgressPercent` | 200 |
| Query admin `students where projectNameStatus == pending` | 200, có dòng |

Đối chứng âm R1: chạy đúng script này trên code `92db997` → **45/50**, FAIL ở: workspace hợp lệ và workspace có tham số giả (lộ `projectStep`, `canSubmit`), workspace theo trạng thái (3 dạng phản hồi), `submit-proposal` (403/200, 2 dạng), `submit-report` (200/403, lộ chữ "duyệt").

## 8. Browser smoke

`npm run smoke:gate1` — Firestore + Auth emulator (config riêng `firebase.gate1-smoke.json`, không sửa `firebase.json`), project `demo-hungtran-gate1`, dữ liệu giả, Vite dev server cổng 5179 nối emulator, handler Netlify chạy local, Edge/Chrome headless điều khiển qua CDP (không thêm dependency). Script từ chối chạy nếu emulator không local. Ảnh chụp lưu ở `%TEMP%\hungtran-gate1-browser-smoke` (không commit).

Kết quả branch: **24/24 PASS**.

| Kiểm tra | Kết quả |
| --- | --- |
| Nhập mã lớp ở trang chủ → roster, không đăng nhập; roster không có dữ liệu riêng | PASS |
| Chọn tên → trang chủ học sinh (buổi 3/14, hành trình học tập); không có %, báo cáo, tên dự án, link, trạng thái | PASS |
| Bài học: nội dung bài công khai hiển thị; không có dữ liệu riêng | PASS |
| Trang dự án của học sinh đã duyệt, chờ duyệt, chưa gửi: **text giống hệt nhau** (sau khi thay tên); có form đề xuất và form báo cáo; không có dữ liệu riêng hay nhãn trạng thái | PASS |
| Gửi đề xuất qua UI: học sinh mới và học sinh đã duyệt nhận cùng phản hồi `200 {receipt}`; tên đã duyệt không đổi; đề xuất học sinh mới vào `pending` | PASS |
| 40 phản hồi function mà trình duyệt nhận: không chuỗi bí mật, không `approved/pending/rejected`; `student-workspace` chỉ `fullName,id` | PASS |
| Direct URL từ trình duyệt học sinh: REST `students/*`, `reports/*`, `classes/*`, query `students` theo `projectNameStatus` và `classId` | 403 cả 6 |
| GET `/.netlify/functions/student-workspace?...` | `{"error":"Chỉ hỗ trợ POST."}`, không dữ liệu |
| `/admin/students` khi chưa đăng nhập | Chuyển về trang đăng nhập, không dữ liệu |
| Admin đăng nhập (Auth emulator) → Học sinh: thấy `DuAnBiMat` (Đã duyệt, 73%), `TenDangCho` (Chờ duyệt), đề xuất mới gửi từ cổng (Chờ duyệt) | PASS |
| Admin → Báo cáo & nộp bài: thấy học sinh, tên dự án, trạng thái báo cáo | PASS |

Đối chứng âm: cùng harness trên code `92db997` → FAIL ngay ở trang chủ (lộ "Đã duyệt", "Đang làm sản phẩm") và trang dự án của học sinh đã duyệt không có form đề xuất (UI khác theo trạng thái).

## 9. Lệnh kiểm tra

| Lệnh | Kết quả |
| --- | --- |
| `npm run lint` | PASS — 0 lỗi, 711 warning (candidate: 0 lỗi, 727 warning) |
| `npm run build` | PASS; quét `dist/assets` không có `EMULATOR_HOST`, `127.0.0.1:8085`, `9099` |
| `npm test -- --run` | PASS — 78 file, 425/425 (cần env Firebase giả, xem ghi chú) |
| `npm run test:migration` | PASS — 40/40 |
| `npm run test:rules` | PASS — 68/68 |
| `npm run probe:gate1` | PASS — 50/50 |
| Probe trên `92db997` (đối chứng âm) | Đạt mục đích — 45/50 |
| `npm run smoke:gate1` | PASS — 24/24 |
| Smoke trên `92db997` (đối chứng âm) | Đạt mục đích — FAIL đúng chỗ |
| `git diff --check` | PASS |
| `npm run audit:security:gate` | NOT RUN — không đổi dependency |

Ghi chú: worktree không có `.env`. Không có `VITE_FIREBASE_*` thì 6 suite lỗi lúc import với `auth/invalid-api-key`; đây là lỗi môi trường. `npm test` chạy với giá trị giả cho project demo, không dùng secret thật. Trên Windows, Java của Firestore emulator đôi khi còn giữ cổng 8085 sau `emulators:exec`; chỉ dừng tiến trình do chính lần chạy đó tạo (đối chiếu giờ khởi động).

## 10. Thay đổi workflow cần Owner biết

- **W1 — Gửi lại đề xuất:** học sinh đã duyệt (hoặc có tên legacy) bấm gửi đề xuất vẫn nhận "Đã gửi đề xuất tới giáo viên", nhưng server không ghi gì để giữ tên đã duyệt. Form có ghi chú chung: muốn đổi tên đã duyệt thì báo giáo viên. Học sinh chờ duyệt gửi lại sẽ thay đề xuất đang chờ; học sinh bị từ chối gửi lại sẽ thành `pending`.
- **W2 — Báo cáo tiến độ:** trong lớp đang ở giai đoạn sản phẩm cuối khóa, server nhận báo cáo của mọi học sinh, không còn chặn học sinh chưa được duyệt tên. Báo cáo vẫn Admin-only; Admin thấy học sinh nào báo cáo khi chưa có tên duyệt.
- Học sinh biết kết quả duyệt qua giáo viên trên lớp, không qua cổng.

## 11. Chưa làm và lý do

- Không thêm đăng nhập/PIN/OTP, không đổi schema, không migration, không đổi mini-game.
- Spy (`spySessions/*`) vẫn mở một phần quyền đọc cho guest trong lớp mở. Cờ đang tắt; đổi rules Spy là đổi state machine mini-game → Gate 2/V0.3.
- Luồng phản hồi kiến thức và upload code (cờ tắt) vẫn đọc collection nay đã Admin-only. Bật lại cờ sẽ bị permission-denied cho tới khi chuyển đọc sang function. Test ranh giới khóa hai cờ ở `false`.
- Ghi `projectCodeSubmissions/*/files` vẫn theo predicate cũ; cờ tắt, thuộc Gate 2.

## 12. Rủi ro còn lại

- R1 (trạng thái đề xuất qua `projectStep`/`canSubmit*`): **đã xử lý** — xem G1-07, mục 7, mục 8.
- **R2:** Biên lai trên máy (buổi + giờ gửi, giờ gửi đề xuất) thấy được bởi người dùng chung máy chọn cùng tên. Không có tên file, tiến độ, nội dung hay trạng thái duyệt.
- **R3 (UX):** Học sinh không thấy tên dự án, %, link đã lưu, kết quả duyệt; form báo cáo không điền sẵn. Hệ quả trực tiếp của Option A.
- **R4:** Replay vẫn trả 200 cho `driveFileId` đã tồn tại (oracle ID). Drive file ID không đoán được; không lộ metadata.
- **R5:** Rules mới chưa deploy. Production vẫn chạy rules cũ cho tới khi Owner deploy rules + functions + client.
- **R6 (thấp):** Nhánh gửi lại đề xuất của học sinh đã duyệt không ghi Firestore nên có thể nhanh hơn vài chục ms. Muốn suy ra trạng thái qua thời gian cần đo lặp nhiều lần và vẫn phải biết đúng tên học sinh; rate limit 40 lần/IP. Không xử lý trong Gate 1.

## 13. Rollback

- Code: revert hai commit Gate 1 trên branch (theo thứ tự ngược). Không migration, không đổi dữ liệu.
- Rules (khi đã deploy): deploy lại `firestore.rules` của `6442978`. Thứ tự rollout khuyến nghị: functions + client trước, rules sau; rollback ngược lại.
- Dữ liệu: không có thay đổi dữ liệu nên không cần khôi phục. Biên lai cũ trên máy vẫn đọc được (chỉ bị lọc field).

## 14. Kết luận Gate 1

**PASS.** Mọi tiêu chí Gate 1 có evidence chạy thật kèm đối chứng âm: rules (68/68), API và direct URL (50/50), browser smoke trên emulator (24/24), unit test (425/425), build, lint, migration. R1 đã đóng; không còn blocker. W1, W2 là thay đổi workflow cần Owner xác nhận khi review; R2–R6 là rủi ro còn lại đã ghi nhận, không chặn Gate 1.

## 15. Xác nhận

Chưa tạo Pull Request, chưa merge, chưa push `main`, chưa deploy production, chưa đổi rules/dữ liệu/secret production, chưa chạy migration. Chưa bắt đầu Gate 2.
