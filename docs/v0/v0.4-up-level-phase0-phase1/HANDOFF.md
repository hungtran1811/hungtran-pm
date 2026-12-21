# V0.4 — Up Level Phase 0 và Phase 1

Nguồn chính thức: `hungtranpm_UpLevel_Phase0_Phase1_APPROVED_SPEC.md` (owner-approved). Tài liệu này thay cho mọi thiết kế Up Level cũ (bản V3 dựa trên PIN, `classEnrollments`, `classProgressions`) trong phạm vi task.

## Baseline và branch

- Branch: `cursor/v0-3-remove-showdown-knowledge-feedback` (tiếp tục, không tạo branch mới)
- Baseline: `d13f2d4afb7e8c3554c64fa2d9d927f9d3b1f1b0` (V0.3 corrective review)
- `origin/main`: `cc4dde30e594da64ccdefc4740aa7795e7df759c`, không đổi
- Không ghi Firestore, không migration, không deploy, không UI wizard, không đổi rules/index

## Phase 0 — Audit nguồn (chỉ đọc)

### Mô hình lớp và vòng đời

| Vị trí | Nội dung |
|---|---|
| `src/models/index.js` `toClassModel` (L11–53) | `classCode` (id doc, giữ hoa thường khi tạo), `status` `active|completed|archived`, `hidden`, `curriculumProgramId`, `curriculumPhase` `learning|final`, `curriculumCurrentSession`, `finalMode`, `studentAccessCode`, `courseHistory[]`, `currentCourseStartedAt`, `previousClassCode`, `nextClassCode`, `cohortId`, `studentCount`, `driveFolderId`, `completedAt`, `createdAt` |
| `src/services/classes.service.js` `createClass` (L86–109) | Doc id = `classCode.trim()`; không ghi `currentCourseStartedAt`, `courseHistory`, `cohortId` hay id khóa học nào |
| `updateClass`/`setClassStatus` (L124–172) | Đổi `status`; vào `completed/archived` thì ghi `completedAt` |
| `src/lib/classStatus.js` | `isArchivedClassStatus` = completed/archived; `isOperationalClassStatus` = active/completed |
| `src/lib/classAccessCode.js` | `normalizeClassLookupInput` (NFKC, trim, upper) cho so sánh; `preserveClassCode` giữ hoa thường; `classShortCodes`, `classIsLookupEligible` (active và không hidden) |

### Mô hình học sinh và trường của khóa hiện tại

`toStudentModel` (L55–105): định danh ổn định là `id` doc `students/{studentId}`. `classId`/`classCode` chỉ là mirror của lớp hiện tại (truy vấn roster dùng `where('classId','==',classCode)` trong `students.service.js` L30–122). Trường gắn với khóa hiện tại: `currentStatus`, `currentStage`, `currentProgressPercent`, `currentDifficulties`, `project*` (tên, đề xuất, chủ đề, link GitHub/Canva/Slides/Other), `latestReportId`, `lastReportedAt`, `progressStalledCount`, `lastOpened*`, `openedLessonIds`. Lịch sử: `pastCourses[]` (programId, programName, projectName, progressPercent, links, endedAt), không có id khóa học.

### courseHistory, pastCourses và course window

| Helper | Hành vi |
|---|---|
| `src/lib/courseHistory.js` `courseWindowContains` | Bản ghi thuộc khóa nếu `start <= t < end`; thiếu `end` là khóa đang chạy |
| `classifyCourseScope(classDoc, key)` | `current`: tin cậy nếu chưa có history hoặc có `currentCourseStartedAt`; `'<index>'`: cần đủ `startedAt` + `endedAt` |
| `filterRecordsByCourse` | Lọc báo cáo/nộp file theo cửa sổ thời gian; không chắc chắn thì trả rỗng |
| `planCourseSwitch` | Planner thuần cho "đổi khóa trong cùng lớp": đẩy khóa cũ vào `courseHistory`, reset học sinh **active**, đẩy `pastCourses` |
| `classes.service.js` `switchClassCourse` (L213–250) | Ghi batch theo `planCourseSwitch`. **Không có caller UI** (V6.3 KNOWN_ISSUES) |
| `addStudiedCourse` (L178–198) | Admin thêm khóa đã học thủ công: entry chỉ có `endedAt`, **không có `startedAt`** |
| `removeStudiedCourse` (L200–211) | Xóa entry theo **chỉ số mảng** (`splice`) |

### Phạm vi báo cáo và nộp file Drive

- `reports`: có `classId` + `classCode` (= mã lớp lúc nộp), `studentId`, `submittedAt`, link dự án tại thời điểm nộp. Truy vấn theo `classId` (`reports.service.js` L86, L94). Không có id khóa học.
- `submissions` (Drive): `classCode`, `studentId`, `lessonKey`, `driveFileId`, `driveFolderId`, `attempt`, `isLatest`, `submittedAt`. Functions `drive-complete-submission.js` (L52–59, L230–233) và `drive-list-my-submissions.js` (L60–62) truy vấn theo `classCode + studentId + lessonKey`; folder Drive theo mã lớp (`_lib/driveFolders.js` L62–73).
- Học sinh: `DriveSubmitPage.jsx` L58 dùng `filterRecordsByCourse(…, 'current', …)`; `ProgressReportHistory.jsx` dùng `courseWindowContains`; `ProgressReportView`/`FinalProjectStudentView` dùng `currentCourseStartedAt`.
- Admin: `Reports.jsx` L361–370 dùng `classifyCourseScope` + `filterRecordsByCourse` cho báo cáo và file; chọn khóa theo chỉ số `courseHistory` (L635–644).

### Route lịch sử khóa và reader

- Học sinh: `/c/:classCode/history/:courseIndex` → `StudentCourseHistoryRoute` (`StudentPortal.jsx` L623–674) đọc `classDoc.courseHistory[index]`, mở lại bài giảng của `programId` ở chế độ chỉ đọc. Không đọc báo cáo/file cũ.
- Admin: `Classes.jsx` L459/L473 (thêm/xóa khóa đã học), L500–512 và L611 (hiển thị), `StudentHistoryModal` (báo cáo của học sinh), `Reports.jsx` bộ chọn khóa.

### Firestore rules liên quan (không đổi trong task)

| Collection | Rule hiện tại (`firestore.rules`) |
|---|---|
| `classes` | L732–735: đọc nếu Admin hoặc `isClassReadableByPortal` (không hidden, active/completed/archived); ghi Admin |
| `students` | L751–764: `get` nếu `active == true`; `list` nếu active và lớp `isHistoryVisibleClass`; update công khai giới hạn field |
| `reports` | L766–771: đọc nếu Admin hoặc `isReadableStudentReport` (L602–608: lớp history-visible và học sinh đang active trong lớp đó) |
| `submissions` | L773–777: chỉ Admin đọc |

### Scaffolding Up Level / migration đang có

- `scripts/up-level-history-audit.js`: script thế hệ V3 (PIN, `classEnrollments`, `classStudentStates`, `studentCredentials`), có `--apply` ghi emulator. Không thuộc thiết kế được duyệt; Phase 1 không dùng, không chạy.
- Không có `courseRunId` ở bất kỳ đâu trong `src`, `netlify`, `firestore.rules`.

### Kết luận audit

| Câu hỏi | Kết quả |
|---|---|
| Trường đang đóng vai trò định danh khóa học | Không có id. Thực tế dùng cặp (`classCode`, cửa sổ thời gian `currentCourseStartedAt` / `courseHistory[i].startedAt..endedAt`) và `curriculumProgramId` |
| Trường chỉ là mirror legacy | `students.classId/classCode`, `students.current*`, `students.project*`, `latestReportId`, `lastOpened*` (chỉ phản ánh khóa hiện tại) |
| Thiếu cho courseRunId ổn định | `classes.currentCourseRunId`, `courseHistory[].courseRunId`, `pastCourses[].courseRunId`, `reports.courseRunId`, `submissions.courseRunId` |
| Bản ghi đã mang classCode/classId | `reports` (cả hai), `submissions` (`classCode`), `codeSubmissions`, `spySessions`, `minigameAttendance` |
| Cần phạm vi lịch sử Admin-only sau này | `reports` của khóa cũ, link dự án trong `reports` và `students.pastCourses`, `submissions`, file Drive theo folder lớp |
| Rủi ro dùng mirror học sinh để hiện lịch sử | Sau Up Level, `students.current*`/`project*` bị reset hoặc trỏ lớp mới, nên mọi màn hình đọc mirror để hiển thị khóa cũ sẽ sai |

Rủi ro chi tiết hơn:

1. `courseHistory` định vị theo chỉ số; `removeStudiedCourse` làm dịch chỉ số nên id dựa trên index không ổn định.
2. Entry do `addStudiedCourse` tạo thiếu `startedAt`, nên course window không tin cậy (`missing-history-bounds`).
3. Lớp tạo trước khi có `currentCourseStartedAt` và đã có history thì scope `current` là `unknown`.
4. `students.get` công khai khi `active == true` nên `pastCourses` (kèm link dự án cũ) hiện đọc được bởi người biết `studentId`; trái với Decision 4 nếu áp dụng nghiêm. Phase 1 chỉ mô tả, không sửa rules.
5. `reports` của lớp nguồn vẫn đọc được bởi học sinh còn active trong lớp nguồn khi lớp nguồn còn history-visible. Sau Up Level, học sinh chuyển mirror sang lớp đích nên không còn khớp `memberCanRead` với lớp nguồn; cần xác nhận khi thiết kế rules Phase sau.
6. Folder Drive và truy vấn file theo `classCode`; nếu tái dùng mã lớp cho khóa mới sẽ trộn file hai khóa. Vì vậy Up Level phải sang mã lớp đích mới (planner chặn trùng mã).

## Data-flow hiện tại

```
Admin Classes ──createClass/updateClass──▶ classes/{classCode}
Admin Classes ──addStudiedCourse──▶ classes.courseHistory[] (endedAt only)
(switchClassCourse: no UI caller) ──planCourseSwitch──▶ classes + students (reset active, push pastCourses)
Student portal ──class lookup──▶ classes (status/hidden) ──roster──▶ students where classId == code
Student ──report──▶ reports {classId, classCode, studentId, submittedAt}
Student ──Drive upload (Netlify)──▶ Drive folder(classCode) + submissions {classCode, studentId, lessonKey}
Readers ──classifyCourseScope/filterRecordsByCourse──▶ lọc reports/submissions theo cửa sổ thời gian
```

## Quyết định đã duyệt (áp dụng nguyên văn)

1. **courseRunId ổn định**: hỗ trợ khóa hiện tại, khóa lịch sử, lớp legacy chưa có id; fallback legacy tất định, không ghi dữ liệu; không sinh từ thời điểm hiện tại.
2. **Chọn mặc định**: tất cả học sinh active của lớp nguồn; preview liệt kê đã chọn/loại, số lượng và id. Cho phép truyền danh sách active tường minh, không làm UI.
3. **Học sinh inactive**: không reset, giữ trạng thái khóa nguồn, không tạo mirror khóa đích, không nằm trong lựa chọn, có cảnh báo/thông tin trong preview.
4. **Dữ liệu lịch sử**: báo cáo, link dự án, nộp bài, file của khóa nguồn gắn với course run nguồn, Admin-only. Preview tách bản ghi giữ cho Admin, bản ghi khóa đích bắt đầu rỗng và field sẽ reset.

## Hợp đồng đầu vào planner (đề xuất cho Phase 1)

`planUpLevel(input)` trong `src/lib/upLevelPlanner.js`, hàm thuần, không I/O:

| Trường | Kiểu | Ý nghĩa |
|---|---|---|
| `sourceClass` | object | Dữ liệu lớp nguồn dạng `toClassModel` (cần `classCode`, `status`, `hidden`, `curriculumProgramId`, `curriculumCurrentSession`, `courseHistory`, `currentCourseStartedAt`, `createdAt`, `nextClassCode`, tùy chọn `currentCourseRunId`) |
| `sourceProgram` | object \| null | Chương trình hiện tại (`id`, `name`, `totalSessionCount`) |
| `target` | `{ classCode, className, programId }` | Lớp đích do giáo viên nhập, chưa tồn tại |
| `targetProgram` | object \| null | Chương trình đích (`id`, `name`, `active`, `totalSessionCount`, `finalMode`) |
| `students` | array | Học sinh thuộc lớp nguồn (cả active và inactive) dạng `toStudentModel` |
| `existingClasses` | array | Danh sách lớp hiện có để kiểm tra trùng mã |
| `history` | `{ reports?, submissions? }` \| undefined | Bản ghi lịch sử tùy chọn để đếm; thiếu thì số lượng là `null` |
| `selectedStudentIds` | string[] \| undefined | Lựa chọn active tường minh; bỏ trống = `all-active` |

## Hợp đồng preview object

Theo spec (`version: "up-level-preview-v1"`): `ok`, `operation` (`operationId`, `requestHash`, mã lớp, courseRunId nguồn/đích), `source`, `target` (`initialSession: 0`, `initialProgressPercent: 0`), `selection`, `archive` (reports/projectLinks/submissions/files: `sourceScope: "source-course-run"`, `access: "admin-only"`, `preserved: true`), `resetPlan`, `blockers`, `warnings`, `writesWillOccur: false`, `affectedCollections`. Không có timestamp sinh lúc gọi; cùng input cho cùng output.

## Non-goals

UI wizard, route mới, Netlify Function mới, ghi Firestore, tạo lớp, cập nhật học sinh, migration enrollment/classStudentStates/report, copy Drive, deploy rules/index, backup production, đọc production, PIN/auth, đổi UI lịch sử học sinh, analytics/mini game mới.

## Kế hoạch test

16 nhóm test bắt buộc của spec ánh xạ vào `src/lib/upLevelPlanner.test.js`, cộng chạy lại `src/lib/courseHistory.test.js`. Test số 15 đọc mã nguồn planner và các module nó import (đệ quy) để khẳng định không có `firebase`, `firebase-admin`, `netlify/functions`, Drive API, `localStorage`/`sessionStorage`/`indexedDB`.

## Ranh giới rollback

Phase 0 chỉ thêm tài liệu này. Phase 1 chỉ thêm module thuần và test; không có caller trong app, không ghi dữ liệu. Rollback = revert commit, không cần thao tác dữ liệu.

## File dự kiến cho Phase 1

- Thêm `src/lib/upLevelPlanner.js`
- Thêm `src/lib/upLevelPlanner.test.js`
- Sửa nhỏ `src/lib/courseHistory.js`: tách danh sách giá trị reset học sinh thành hàm export dùng chung cho `planCourseSwitch` và planner (tránh hai danh sách reset lệch nhau)
- Cập nhật tài liệu này với kết quả Phase 1
