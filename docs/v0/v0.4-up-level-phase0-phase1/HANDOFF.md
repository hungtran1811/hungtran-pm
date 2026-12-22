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

## Phase 1 — Kết quả

### File thay đổi

| File | Thay đổi |
|---|---|
| `src/lib/upLevelPlanner.js` | Mới. `planUpLevel`, `resolveCurrentCourseRunId`, `resolveHistoryCourseRunIds`, `proposeTargetCourseRunId`, `stableHash`, `UP_LEVEL_PREVIEW_VERSION` |
| `src/lib/upLevelPlanner.test.js` | Mới. 21 test |
| `src/lib/courseHistory.js` | Tách `studentCourseResetValues()`; `planCourseSwitch` dùng lại, hành vi không đổi |
| `src/lib/courseHistory.test.js` | Thêm 1 test: reset dùng giá trị chung và mảng mới cho mỗi học sinh |

Planner chỉ import `classAccessCode.js` và `courseHistory.js` (đệ quy thêm `constants/index.js`). Không có caller nào trong app; bundle `dist` không chứa planner.

### Quy tắc courseRunId

| Trường hợp | Cách tính |
|---|---|
| Lớp có `currentCourseRunId` | Dùng nguyên giá trị (`source: "stored"`) |
| Khóa hiện tại, lớp legacy | `cr-legacy-` + hash(`current`, mã lớp chuẩn hóa, `curriculumProgramId`, `currentCourseStartedAt` → nếu thiếu thì `createdAt` → nếu thiếu thì chỉ mã lớp) |
| Entry `courseHistory` có `courseRunId` | Dùng nguyên giá trị |
| Entry `courseHistory` legacy | `cr-legacy-` + hash(`history`, mã lớp, programId, startedAt, endedAt, sessionsTaught, thứ tự xuất hiện trong các entry giống hệt). Không dùng chỉ số mảng nên xóa entry khác không làm đổi id |
| Khóa đích | `cr-` + hash(`target`, mã lớp đích chuẩn hóa, programId đích, sourceCourseRunId) |

Hash là cyrb53 (53 bit, hex 14 ký tự), không mã hóa, không dùng thời gian hiện tại. Mã lớp so sánh không phân biệt hoa thường (`normalizeClassLookupInput`). `operationId = "uplevel-" + sourceCourseRunId`; `requestHash` băm phiên bản, lớp nguồn, course run nguồn/đích, mã/tên/chương trình đích, chế độ chọn và danh sách id đã chọn (đã sắp xếp).

### Blocker và warning

| Mã | Loại | Điều kiện |
|---|---|---|
| `SOURCE_MISSING` | blocker | Không có lớp nguồn |
| `SOURCE_NOT_ACTIVE` | blocker | `status` khác `active` (completed, archived…) |
| `SOURCE_HIDDEN` | blocker | Lớp nguồn đang ẩn |
| `SOURCE_ALREADY_UPLEVELED` | blocker | Đã có `nextClassCode` |
| `SOURCE_PROGRAM_MISSING` / `SOURCE_PROGRAM_MISMATCH` | blocker | Lớp chưa gắn chương trình / chương trình truyền vào không khớp |
| `TARGET_CODE_MISSING` / `TARGET_CODE_INVALID` | blocker | Mã đích rỗng / chứa `/`, là `.`/`..`, dài hơn 100 |
| `TARGET_SAME_AS_SOURCE` | blocker | Mã đích trùng mã nguồn |
| `TARGET_CODE_COLLISION` | blocker | Mã đích đã tồn tại (không phân biệt hoa thường, mọi trạng thái) |
| `TARGET_PROGRAM_MISSING` / `TARGET_PROGRAM_INACTIVE` | blocker | Thiếu/không khớp chương trình đích / chương trình đang tắt |
| `SELECTION_UNKNOWN_STUDENT` / `SELECTION_INCLUDES_INACTIVE` | blocker | Danh sách chọn tường minh có id lạ / có học sinh inactive |
| `NO_SELECTED_STUDENTS` | blocker | Không có học sinh active nào được chọn |
| `LEGACY_COURSE_RUN_ID` | warning | Dùng id suy ra cho lớp legacy |
| `SOURCE_COURSE_WINDOW_UNRELIABLE` | warning | Không xác định mốc khóa hiện tại; số bản ghi lịch sử để `null` |
| `EARLY_UP_LEVEL` | warning | Buổi hiện tại < tổng buổi |
| `TARGET_CODE_ALIAS_CONFLICT` | warning | Mã đích trùng mã ngắn của lớp đang mở |
| `TARGET_CLASS_NAME_MISSING` | warning | Chưa có tên lớp đích |
| `TARGET_SAME_PROGRAM` | warning | Lớp đích học lại cùng chương trình |
| `STUDENTS_OUTSIDE_SOURCE` | warning | Có học sinh truyền vào không thuộc lớp nguồn (bị bỏ qua) |
| `INACTIVE_STUDENTS_KEPT` | info | Liệt kê học sinh inactive giữ nguyên trạng thái khóa nguồn |

### Preview mẫu (rút gọn, sinh bằng Node từ dữ liệu giả)

```json
{
  "ok": true,
  "version": "up-level-preview-v1",
  "operation": {
    "operationId": "uplevel-cr-legacy-17f2aa1e9045e1",
    "requestHash": "1689000bdde55e",
    "sourceClassCode": "WEB1",
    "targetClassCode": "WEB2",
    "sourceCourseRunId": "cr-legacy-17f2aa1e9045e1",
    "targetCourseRunId": "cr-1c29afacd5d666"
  },
  "source": { "classCode": "WEB1", "status": "active", "programId": "web-basic", "currentSession": 12, "totalSessions": 14, "courseRunId": "cr-legacy-17f2aa1e9045e1", "courseRunIdSource": "legacy-fallback", "historyCourseRuns": [], "studentCount": 3 },
  "target": { "classCode": "WEB2", "programId": "web-advanced", "className": "Lop Web 2", "courseRunId": "cr-1c29afacd5d666", "initialSession": 0, "initialProgressPercent": 0, "initialRecords": { "reports": 0, "projectLinks": 0, "submissions": 0, "files": 0 } },
  "selection": { "mode": "all-active", "selectedStudentIds": ["s1", "s2"], "inactiveStudentIds": ["s3"], "excludedStudentIds": ["s3"], "selectedCount": 2, "inactiveCount": 1, "excludedCount": 1 },
  "archive": {
    "reports": { "sourceScope": "source-course-run", "access": "admin-only", "preserved": true, "sourceCourseRunId": "cr-legacy-17f2aa1e9045e1", "location": { "collection": "reports", "classCode": "WEB1" }, "recordCount": 1, "countReliable": true },
    "projectLinks": { "...": "tương tự, location students.pastCourses, recordCount 1" },
    "submissions": { "...": "tương tự, location submissions, recordCount 1" },
    "files": { "...": "tương tự, location drive, recordCount 1" }
  },
  "resetPlan": {
    "activeStudentIds": ["s1", "s2"],
    "inactiveStudentIds": ["s3"],
    "inactivePolicy": "keep-source-state",
    "resetFields": ["currentStatus", "currentStage", "currentProgressPercent", "…", "openedLessonIds", "lastReportedAt", "lastOpenedAt"],
    "mirrorFields": [{ "field": "classId", "value": "WEB2" }, { "field": "classCode", "value": "WEB2" }],
    "preservedFields": ["id", "fullName", "fullNameKey", "active", "pastCourses", "createdAt"],
    "appendPastCourse": true
  },
  "blockers": [],
  "warnings": [
    { "code": "LEGACY_COURSE_RUN_ID", "details": { "basis": "currentCourseStartedAt" } },
    { "code": "EARLY_UP_LEVEL", "details": { "currentSession": 12, "totalSessions": 14 } },
    { "code": "INACTIVE_STUDENTS_KEPT", "severity": "info", "details": { "studentIds": ["s3"] } }
  ],
  "writesWillOccur": false,
  "affectedCollections": [
    { "collection": "classes", "documentCount": 2, "operations": ["create-target-class", "complete-source-class-with-nextClassCode"] },
    { "collection": "students", "documentCount": 2, "operations": ["append-pastCourses", "reset-current-course-fields", "mirror-target-class"] }
  ]
}
```

`affectedCollections` mô tả thao tác tương lai; `reports`, `submissions` và file Drive không nằm trong danh sách vì được giữ nguyên tại course run nguồn.

### Ánh xạ 16 test bắt buộc

| # | Test (`src/lib/upLevelPlanner.test.js` trừ khi ghi khác) |
|---|---|
| 1 | `returns a successful preview for a valid active source class` |
| 2 | `selects every active student by default` |
| 3 | `excludes inactive students from the default selection and reports them` |
| 4 | `gives inactive students no reset plan and blocks selecting them explicitly` |
| 5 | `resolves the same source courseRunId on repeated calls`, `never derives a courseRunId from the current time` |
| 6 | `gives legacy course history a deterministic fallback courseRunId`, `gives a legacy class without a course start a stable id from stored fields` |
| 7 | `blocks a target class code that already exists, ignoring case` |
| 8 | `blocks a missing or inactive target program` |
| 9 | `blocks a completed or archived source class` |
| 10 | `blocks a source class that is not eligible for the approved workflow` |
| 11 | `marks historical reports, links, submissions and files as preserved and Admin-only`, `counts only records inside the current course window…`, `does not guess history counts when the current course window is unknown` |
| 12 | `starts target progress at zero and lists the fields that reset` |
| 13 | `is deterministic for identical input regardless of student order` |
| 14 | `always reports that no write will occur and does not mutate its input` |
| 15 | `planner isolation › imports no Firestore, Firebase Admin, Netlify, Drive or browser storage code` (duyệt import đệ quy; mutation check: thêm tạm `import … from './firestore.js'` thì test fail, đã gỡ) |
| 16 | `src/lib/courseHistory.test.js` (5 test, gồm 1 test mới cho reset dùng chung) |

Thêm: `supports an explicit active selection without changing the default`, `warns about early up level, the same program and students from other classes`.

### Lệnh kiểm tra và kết quả thực tế

| Lệnh | Kết quả |
|---|---|
| `npx vitest run src/lib/upLevelPlanner.test.js` | 1 file, 21 test pass |
| `npx vitest run src/lib/courseHistory.test.js` | 1 file, 5 test pass |
| `npm test -- --run` (biến `VITE_*` giả giống `.github/workflows/ci.yml`) | 74 file, 419 test pass |
| `npm run test:migration` | 40 pass, 0 fail |
| `npm run build` | Thành công |
| `npm run lint` | 0 error, 688 warning (bằng baseline V0.3); 4 file thay đổi chạy `eslint` riêng: 0 problem |
| `git diff --check` | Sạch |
| `npm run test:rules` | Không chạy: task không đổi `firestore.rules` |

Chạy `npm test` khi không có biến `VITE_FIREBASE_*` thì 8 suite UI lỗi `auth/invalid-api-key` lúc import `src/config/firebase.js`; đây là điều kiện môi trường có sẵn (CI đặt biến giả), không liên quan planner.

### Bằng chứng không ghi dữ liệu

- `src/lib/upLevelPlanner.js` chỉ có hai import tương đối (`classAccessCode.js`, `courseHistory.js`); grep không có `firebase`, `setDoc`, `updateDoc`, `writeBatch`, `addDoc`, `deleteDoc`, `runTransaction`, `fetch(`, `localStorage`, `sessionStorage`, `indexedDB`, `googleapis`.
- Test 15 khẳng định điều này cho toàn bộ cây import.
- Không có file nào trong app import planner; không route, Function, rules, index hay script mới.
- Không chạy emulator, migration, deploy, không kết nối Firebase thật. Preview mẫu sinh bằng `node` từ dữ liệu giả trong bộ nhớ.

### Rủi ro và quyết định còn mở (cần owner)

1. **Lúc nào lưu courseRunId**: id legacy phụ thuộc `curriculumProgramId` và `currentCourseStartedAt`; nếu Admin sửa chương trình của lớp trước khi id được lưu thì id đổi. Phase 2 cần quyết định ghi `currentCourseRunId` (và `courseHistory[].courseRunId`) khi nào.
2. **Lớp nguồn sau Up Level**: preview giả định lớp nguồn chuyển `completed` và ghi `nextClassCode`, lớp đích ghi `previousClassCode`. Chưa có quyết định chính thức.
3. **`NO_SELECTED_STUDENTS` là blocker**: có thể owner muốn cho phép tạo lớp đích rỗng.
4. **Admin-only cho lịch sử chưa được thực thi**: `students.get` công khai khi active (lộ `pastCourses` kèm link cũ) và `reports` đọc được theo `memberCanRead`. Cần thiết kế rules ở phase sau, có test emulator.
5. **Gắn courseRunId cho reports/submissions**: hiện chỉ lọc theo cửa sổ thời gian; entry `addStudiedCourse` thiếu `startedAt` nên đếm lịch sử của các khóa đó không tin cậy.
6. **Tương quan với `planCourseSwitch`**: luồng "đổi khóa cùng lớp" vẫn tồn tại (không có UI). Cần quyết định giữ, hay thay bằng Up Level sang mã lớp mới.
7. **Folder Drive** theo mã lớp: lớp đích sẽ có folder mới; chưa có kế hoạch liên kết folder nguồn cho Admin.

### Cần duyệt trước Phase 2

- Chốt các mục 1–3 ở trên.
- Duyệt thiết kế ghi (service hoặc Netlify Function Admin-only), idempotency theo `operationId`/`requestHash`, giới hạn batch và kế hoạch rollback dữ liệu.
- Duyệt thay đổi `firestore.rules` cho phạm vi lịch sử Admin-only kèm test emulator.
- Duyệt UI wizard (nếu có) và nơi hiển thị preview.

## Takeover checkpoint — 2026-12-21

- Worktree reviewed: `D:\Code\Project\VibeCoding\hungtran-pm-v03`
- Branch: `cursor/v0-3-remove-showdown-knowledge-feedback`
- HEAD before checkpoint: `1e7bf86` (`Up Level Phase 1: pure planner and preview object`)
- Working tree before checkpoint: clean. The primary workspace at `hungtran-pm` is on `cursor/v0-2-1-release-stabilization` with unrelated uncommitted changes, so it was left untouched.
- Phase 0/1 commits are present locally and preserved. The branch is ahead of origin by two commits and has not been pushed.
- Validation: planner/course history 26/26, full Vitest 419/419, migration tests 40/40, build passed, lint passed with 0 errors and 688 existing warnings, diff check clean.
- No Firestore, emulator write, migration apply, production data, rules, deploy, or push was performed.
- Phase 2 remains blocked by the open owner decisions and security rules work listed below. The next safe vertical slice is A1 contract hardening, followed by A2 Admin-only history rules and emulator tests.

## Corrective patch status after Phase 1

The repository now contains an Admin-only write vertical slice on top of the Phase 0/1 planner contract:

- `src/pages/admin/UpLevelModal.jsx` shows the planner preview and lets an Admin select the target program, target class code, and active students.
- `netlify/functions/up-level.js` authenticates the caller as an active Admin before invoking the write path.
- `netlify/functions/_lib/upLevelTransaction.js` performs the class, roster, program, collision, idempotency, and request-hash reads inside an Admin SDK transaction. It creates the target class, completes the source class, moves selected active students, preserves source history, and leaves inactive students in place.
- `scripts/up-level-emulator-test.mjs` covers collision rejection, idempotent retry, request-hash mismatch, Admin auth, and concurrent same-source requests.

The write path is still an emulator-gated corrective slice. It does not perform a production migration, copy Drive files, change production data, or deploy Firebase/Netlify. The Phase 2 planning items above remain open for a future owner-approved migration and rules rollout. The source class student count is recomputed from the transaction roster after selected students move, while the target count equals the selected active roster.
