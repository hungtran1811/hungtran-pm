# V0.3 — Gỡ Coding Showdown và Phản hồi buổi học (Knowledge Feedback)

## Phạm vi

- Baseline: `origin/main` @ `cc4dde30e594da64ccdefc4740aa7795e7df759c`
- Branch: `cursor/v0-3-remove-showdown-knowledge-feedback`
- Quyết định của owner: gỡ vĩnh viễn Coding Showdown và Knowledge Feedback. Giữ dữ liệu Firestore cũ, chỉ Admin đọc/ghi. Không archive, không xóa dữ liệu trong đợt này.
- Giữ nguyên: Spy và các mini game khác, quiz/practice, báo cáo tiến độ, nộp Drive, tài liệu buổi học, curriculum editor, khóa đã học, scaffolding Up Level.

## File đã xóa (35)

Coding Showdown (29):

- `scripts/build_legacy_bank.py`, `scripts/build_r3_matrix.py`, `scripts/build_showdown_matrix.py`, `showdown_matrix_new.txt`
- `src/data/showdownDefaultMatrix.js`, `showdownLegacyBank.js`, `showdownMatrixBank.js`, `showdownMatrixBankLegacy.js`, `showdownSeedBank.js`
- `src/hooks/useShowdownSession.js`
- `src/lib/showdownConstants.js`, `showdownQuestionEngine.js`, `showdownSessionContract.js`, `showdownSessionContract.test.js`, `showdownSpeedBonus.js`, `showdownSync.js`, `useShowdownStepSync.js`
- `src/pages/ShowdownPresentationPage.jsx`
- `src/pages/admin/games/CodingShowdownGame.jsx`, `ShowdownBankManager.jsx`, `ShowdownHistory.jsx`, `ShowdownStage.jsx`
- `src/pages/student/ShowdownStudentView.jsx`
- `src/services/showdown.service.js`, `showdownBank.service.js`
- `src/ui/components/games/ShowdownLeaderboard.jsx`, `ShowdownSessionQuestionPicker.jsx`, `ShowdownSessionUi.jsx`, `ShowdownSyncOverlay.jsx`

Knowledge Feedback (3):

- `src/pages/admin/Feedback.jsx`
- `src/services/knowledgeReports.service.js`
- `src/ui/components/SubmissionDisplay.jsx` (UI kit riêng của panel feedback, không còn importer)

Corrective review — chuỗi editor mồ côi sau khi gỡ Showdown (3):

- `src/ui/components/CodeQuestionPanel.jsx`: không còn importer nào.
- `src/ui/components/CodeEditor.jsx`: chỉ `CodeQuestionPanel.jsx` import.
- `src/lib/pythonRunner.js` (Pyodide qua CDN jsDelivr): chỉ `CodeQuestionPanel.jsx` import.

Không có test, route, CSP hay `vite.config.js` nào tham chiếu ba file này.

## Dependency đã gỡ

| Package | Caller trước khi gỡ | Sau khi gỡ |
|---|---|---|
| `@uiw/react-codemirror` | `CodeEditor.jsx` | Không còn caller |
| `@codemirror/lang-python` | `CodeEditor.jsx` | Không còn caller |
| `@codemirror/theme-one-dark` | `CodeEditor.jsx` | Không còn caller |

- Gỡ bằng `npm uninstall --package-lock-only` để không đụng `node_modules` dùng chung của worktree khác.
- `package-lock.json` chỉ mất các package transitive của cây CodeMirror: `@codemirror/*` (autocomplete, commands, language, lint, search, state, view), `@lezer/*` (common, highlight, lr, python), `@marijn/find-cluster-break`, `@uiw/codemirror-extensions-basic-setup`, `codemirror`, `crelt`, `style-mod`, `w3c-keyname`, `@babel/runtime`. Không có package nào được thêm hay đổi version.
- `@codemirror/view` chỉ là phụ thuộc transitive, chỉ `CodeEditor.jsx` import trực tiếp.
- `vite.config.js` còn điều kiện `id.includes('/@babel/runtime/')` khi gom chunk vendor; điều kiện này vô hại khi package không còn, giữ nguyên để diff nhỏ.
- `dist` sau build không còn chuỗi `codemirror` hay `pyodide`, không có chunk `editor-*` hay `ShowdownStudentView-*`.

## File dùng chung đã sửa

- Routing và cờ: `src/App.jsx` (bỏ `/present/:sessionId`; `/admin/feedback` chuyển về `/admin/reports?tab=progress` qua `progressReportsPath`), `src/config/features.js` (bỏ `FEATURE_CODING_SHOWDOWN_ENABLED`, `FEATURE_KNOWLEDGE_FEEDBACK_ENABLED`).
- URL Reports: mới `src/lib/reportsUrl.js` (helper chuẩn hóa `tab`), `ReportsHub.jsx` tự đổi `tab` khác `progress` thành `progress` với `replace`.
- Cổng học sinh: `StudentPortal.jsx`, `StudentGameJoinNotice.jsx`, `StudentBottomNav.jsx`, `LessonsView.jsx` (bỏ form phản hồi và badge "Đã gửi"), `useStudentGameEntry.js` (chỉ còn Spy), `useStudentClassRoster.js` (bỏ tải danh sách buổi đã phản hồi).
- Admin: `MiniGames.jsx`, `adminGames.js` (5 game), `ReportsHub.jsx` (một panel báo cáo, không còn tab), `AnalyticsPage.jsx`, `Classes.jsx`, `ClassOverviewTable.jsx` (bỏ cột "Hiểu bài TB"), `StudentHistoryModal.jsx` (timeline chỉ còn báo cáo).
- Lib/model: `adminPanelData.js`, `analyticsData.js`, `classAnalytics.js`, `submissionTracking.js`, `models/index.js`, `utils/exportText.js`.
- Test: `adminGames.test.js`, `adminPanelData.test.js`, `analyticsData.test.js`, `LessonsView.test.js`, `LessonsView.resources-flag.test.js`, `StudentPortal.roster.test.js`, `firestoreWriteShapes.test.js`, `firestore-rules/student-flows.test.js`, mới: `firestore-rules/retired-features.test.js`, `src/lib/reportsUrl.test.js`, `src/pages/admin/ReportsHub.test.js`.
- Cấu hình: `firestore.rules`, `firestore.indexes.json` (bỏ index `knowledgeReportStudentSummaries` và `showdownSessions`), `package.json` (bỏ script `migrate:feedback-index*` và 3 dependency CodeMirror), `package-lock.json`.
- Tài liệu: `README.md`, `docs/MAINTENANCE.md`, `docs/SMOKE_TEST.md`, `docs/SMOKE_TEST_CHECKLIST.md`, `.github/pull_request_template.md`, ghi chú archived trong `scripts/migrate-student-feedback-index.js`.

## Collection giữ lại (Admin-only)

| Tính năng | Collection |
|---|---|
| Knowledge Feedback | `knowledgeReports`, `knowledgeReportReceipts`, `knowledgeReportStudentSummaries`, `studentFeedbackIndex` |
| Coding Showdown | `showdownSessions` (kèm mọi subcollection), `showdownAnswerKeys`, `showdownQuestions`, `showdownMatrices` |

Trường `classes.activeShowdownSessionId` trên dữ liệu cũ được giữ nguyên; app không đọc trường này nữa.

## Thay đổi Firestore Rules

- Mỗi collection ở bảng trên chỉ còn `allow read, write: if isAdmin();` (`showdownSessions` có thêm `match /{document=**}` cũng Admin-only).
- Xóa toàn bộ helper tạo/đọc public của Knowledge Feedback và Showdown.
- Đổi tên helper còn dùng chung: `isOpenKnowledgeFeedbackTarget` → `isOpenLearningActivityTarget` (quiz/practice), `isKnowledgeReceiptIdShape` → `isLessonActivityIdShape` (`quizAttemptReceipts`, `studentQuizLatest`, `practiceQuizSubmissions`). Logic giữ nguyên.

Bằng chứng Admin-only (`firestore-rules/retired-features.test.js`, 7 test, emulator):

- Guest (chưa đăng nhập), học sinh (auth có `studentId`) và giáo viên không phải Admin: bị từ chối get/list mọi doc và subcollection cũ, bị từ chối create/update/delete.
- Admin: get và list được tất cả.
- `student-flows.test.js`: batch feedback (report + receipt + summary + index) của học sinh nay `assertFails`.
- Mutation check: tạm đổi `knowledgeReports` thành `allow read: if true` thì 3/7 test fail (guest, student, non-admin read); sau đó đã khôi phục rules, hash khớp bản gốc.

## Chuẩn hóa URL Reports cũ

| URL vào | URL sau khi tải | Bằng chứng |
|---|---|---|
| `/admin/feedback?class=WEB1` | `/admin/reports?class=WEB1&tab=progress&lesson=L02` | Browser smoke |
| `/admin/reports?tab=feedback&class=WEB1` | `/admin/reports?tab=progress&class=WEB1&lesson=L02` | Browser smoke |
| `/admin/reports?tab=feedback&class=WEB1` | `tab=progress`, `class=WEB1`, panel nhận `selectedClass=WEB1`, không có prop `tab` | `ReportsHub.test.js` |
| `/admin/reports?tab=progress&class=WEB1` | Giữ nguyên | `ReportsHub.test.js` |
| `/admin/feedback?class=WEB1` | `/admin/reports`, `tab=progress`, giữ `class` | `ReportsHub.test.js`, `reportsUrl.test.js` |

`lesson=L02` do `Reports.jsx` tự thêm theo buổi hiện tại của lớp. `ReportsHub` không có state `tab`; chuẩn hóa dùng `replace` nên nút Back không quay lại URL `tab=feedback`. Mutation check: vô hiệu effect chuẩn hóa thì test `normalizes ?tab=feedback…` fail, đã khôi phục.

## Lệnh kiểm tra và kết quả thực tế

Chạy lại sau corrective review, trên đúng trạng thái commit:

| Lệnh | Kết quả |
|---|---|
| `npm test -- --run` | 73 file, 397 test pass |
| `npm run test:migration` | 40 pass, 0 fail |
| `npm run test:rules` | 3 file, 63 test pass (Firestore emulator) |
| `npm run build` | Thành công |
| `npm run lint` | 0 error, 688 warning. Warning là `no-unused-vars` dương tính giả với JSX có sẵn từ trước; so với baseline: `App.jsx` 36→35, `ReportsHub.jsx` 4→2, file mới 0 warning |
| `git diff --check` / `git diff --cached --check` | Sạch cả unstaged lẫn staged |

## Grep còn sót và giải thích

- `FEATURE_CODING_SHOWDOWN_ENABLED`, `FEATURE_KNOWLEDGE_FEEDBACK_ENABLED`, `CodingShowdown`, `knowledgeReports.service`: không còn trong `src`, `scripts`, `firestore-rules`, `package.json`, `package-lock.json`. Chỉ còn trong file handoff này và tài liệu lịch sử `docs/v4/SCOPE_AND_FINDINGS.md`, `docs/v5/FEATURE_INVENTORY.md`, `docs/SMOKE_TEST_RESULTS.md`.
- `CodeQuestionPanel`, `CodeEditor`, `pythonRunner`, `@uiw/react-codemirror`, `@codemirror/lang-python`, `@codemirror/theme-one-dark`: không còn trong code, `package.json` hay lockfile. `CodeEditor` còn trong `docs/v4/SCOPE_AND_FINDINGS.md` (PERF-07, hồ sơ lịch sử) và file handoff này.
- `showdown.service|knowledgeReports.service|CodingShowdown|FeedbackPanel` trong `src`: chỉ còn assertion phủ định `not.toHaveProperty('loadFeedbackPanelSnapshot')` trong `src/lib/adminPanelData.test.js`.
- `src/lib/adminGames.test.js`: assertion phủ định không có `coding-showdown`.
- `src/lib/localDraftCleanup.js`: prefix `showdown-submission:` để Settings dọn draft cũ trên thiết bị.
- `src/lib/adminBackup.js`: vẫn liệt kê `knowledgeReports` để Admin backup dữ liệu lịch sử (Admin được đọc). Đây là chuỗi `knowledgeReports` duy nhất trong `dist` (chunk Settings).
- `scripts/migrate-program-ids.js`: migration Admin SDK cũ có chạm `knowledgeReports`; không chạy.
- `scripts/migrate-student-feedback-index.js`: đánh dấu archived, không chạy.
- Tài liệu lịch sử V4/V5/V6 và `docs/SMOKE_TEST_RESULTS.md`: giữ nguyên làm hồ sơ.
- `dist`: không còn `showdownSessions`, `showdownAnswerKeys`, `knowledgeReportReceipts`, `studentFeedbackIndex`, `activeShowdownSessionId`, "Coding Showdown", "Phản hồi buổi học", `codemirror`, `pyodide`.

## Browser smoke (emulator cục bộ)

Môi trường: Firestore + Auth emulator, project `demo-hungtran-v03`, Vite dev cục bộ trỏ vào emulator qua config tạm (đã xóa sau smoke). Seed: 1 Admin, lớp WEB1 (học kiến thức, buổi 2) có `activeShowdownSessionId` cũ, 3 học sinh, 1 doc `showdownSessions` và 1 doc `knowledgeReports` cũ.

| Hạng mục | Kết quả |
|---|---|
| Admin Mini Game không có Coding Showdown | PASS: 5 game (Quay tên, Lật bài, Hộp bí ẩn, Đoán số, Truy tìm gián điệp) |
| Spy hoạt động | PASS: tạo phòng, học sinh thấy banner và tham gia, lobby Admin cập nhật 1/3 realtime. Chưa chơi trọn một ván vì cần thêm phiên học sinh |
| Cổng học sinh không có banner/listener Showdown | PASS: lớp có `activeShowdownSessionId` nhưng không có banner; không module Showdown nào được tải; console không có lỗi permission (rules mới sẽ chặn nếu còn listener) |
| `/present/:sessionId` không tải dữ liệu Showdown | PASS: chuyển `/404`, 0 request Firestore |
| `/present/spy/:sessionId` hoạt động | PASS: "Phòng chờ · 1 / 3 học sinh đã vào phòng" |
| Admin Reports không có tab Knowledge Feedback | PASS: không có tab; URL cũ `?tab=feedback&class=WEB1` tự chuẩn hóa thành `tab=progress` (corrective review) |
| Lesson reader không có form phản hồi | PASS: 0 `form`, không có chữ "Phản hồi buổi học"/"Gửi phản hồi" |
| Admin Analytics và Classes không có chỉ số feedback | PASS: cột còn LỚP/HS/HOÀN THÀNH/TIẾN ĐỘ TB/GỢI Ý; Classes không còn "Hiểu bài" |
| `/admin/feedback` chuyển an toàn | PASS: về `/admin/reports?tab=progress` |
| Dữ liệu cũ không bị đụng | PASS: doc `showdownSessions` và `knowledgeReports` seed vẫn còn nguyên sau smoke |

Dashboard `/admin` cũng không hiện chỉ số feedback/Showdown và không có lỗi console.

### Spy smoke đầy đủ (corrective review)

Harness thêm wrapper cho `firebase/firestore` trong Vite dev tạm, ghi mọi path mà `collection()`, `doc()`, `collectionGroup()` tạo ra từ code `src`, cùng hook `console.error/warn` và `unhandledrejection` cài trước khi trang tải. Ba tab: Admin, học sinh, màn chiếu.

| Bước | Kết quả |
|---|---|
| Admin tạo phòng | PASS: phòng `spySessions/KPBBEhNcjfq0wgeqEH9d` trạng thái `lobby`, lớp WEB1 |
| Học sinh thấy lời mời | PASS: banner "Truy tìm gián điệp đang diễn ra"; không có Showdown dù lớp còn `activeShowdownSessionId` |
| Học sinh tham gia | PASS: "Đã trong phòng" |
| Lobby cập nhật | PASS: Admin "1 / 3 trong phòng", danh sách chưa vào còn Binh, Chi |
| Mở `/present/spy/:sessionId` | PASS: "Phòng chờ · 1 / 3 học sinh đã vào phòng" |
| Học sinh thoát | PASS: về `/c/WEB1`, banner "Tham gia" hiện lại; vào lại không tạo participant trùng (chỉ `s1`) |
| Không có request Showdown/feedback | PASS: 60 path Firestore ghi nhận ở 3 tab, 0 path chứa `showdown`, `knowledge`, `feedback` |
| Không có lỗi quyền | PASS: 0 log `permission`/`insufficient`/`showdown` ở cả 3 tab |
| `/present/legacy-showdown-1` | PASS: `/404`, chỉ có path khởi tạo chung (`classes`, `curriculumPrograms`, `admins`) |

"Thoát" chỉ rời màn Spy và bỏ `?spy=` khỏi URL, không xóa doc participant, nên lobby vẫn đếm 1/3 sau khi thoát. Hành vi `exitSpy` này giống hệt baseline `cc4dde3`, không phải hồi quy. Chưa chơi trọn một ván vì cần thêm phiên học sinh độc lập.

### Dữ liệu Firestore cũ

Sau cả hai lượt smoke, đọc trực tiếp emulator bằng quyền owner: `showdownSessions/legacy-showdown-1` và `knowledgeReports/WEB1__s1__lesson-1` còn đủ trường, `classes/WEB1.activeShowdownSessionId` vẫn là `legacy-showdown-1`. Không có code hay script nào trong diff xóa hoặc ghi vào các collection cũ.

## Rủi ro còn lại và việc hoãn

- Rules và indexes mới chưa deploy. Khi deploy, index `knowledgeReportStudentSummaries`/`showdownSessions` sẽ không còn trong file; owner quyết định có xóa index trên Firebase hay không (`firebase deploy --only firestore:indexes` sẽ hỏi).
- Chưa có kế hoạch archive cho 8 collection cũ. Không xóa dữ liệu khi chưa có plan được duyệt.
- `node_modules` của máy dev cũ vẫn còn các package CodeMirror cho tới lần `npm ci` tiếp theo; không ảnh hưởng build vì không còn import.
- `npm audit --package-lock-only`: baseline `cc4dde3` và HEAD đều 37 (26 moderate, 9 high, 2 critical). Gỡ CodeMirror không thêm hay bớt lỗ hổng; xử lý audit nằm ngoài phạm vi V0.3.
- Settings vẫn có ngưỡng màu "hiểu bài" (`understandingTone`, `scoringThresholds`) dùng chung; không còn màn hình hiển thị điểm hiểu bài.
- `scripts/migrate-program-ids.js` còn chạm `knowledgeReports`; nếu chạy sau này cần Admin SDK như cũ.
- Học sinh đang mở tab cũ trong lúc deploy có thể còn listener Showdown cũ cho đến khi reload; rules mới sẽ từ chối, app cũ chỉ báo lỗi.

## Xác nhận

- Không merge, không push `main`, không deploy Firebase/Netlify.
- Không chạy migration thật, không đổi secret.
- Không xóa document hay collection Firestore nào. Mọi kiểm tra rules và smoke chạy trên emulator với project demo.
- Commit đầu tiên của V0.3: `0aebc82c4d5bd6a48ed501bcf49496d0f3321385`. Commit corrective review: xem SHA của commit chứa bản handoff này trên branch `cursor/v0-3-remove-showdown-knowledge-feedback`.
