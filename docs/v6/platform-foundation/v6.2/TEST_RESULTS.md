# V6.2 test results

SHA baseline `6a7036d110a5b903868e2f40fddfa668cf6e65b3`. Candidate là commit local chứa file này. Ngày 12/12/2026.

Các mục V6.1 PARTIAL và NOT RUN giữ nguyên trong `docs/v6/platform-foundation/v6.1/TEST_RESULTS.md`. Bảng dưới là ma trận V6.2.

| ID | Trạng thái | Bằng chứng |
|---|---|---|
| BASE-01 | PASS | Commit V6.1 `6a7036d`, không reset working tree |
| BASE-02 | PASS | Test mock và emulator. Không ghi production |
| BASE-03 | PASS | `BASELINE_AND_PERFORMANCE.md` |
| BASE-04 | PASS | `firestore.rules`, indexes, `package.json`, lockfile, `features.js`, `App.jsx` không đổi |
| DAT-01 | PASS | `studentsInClassCodes` và trang Thống kê không gọi `listStudentsByClassCodes` |
| DAT-02 | PASS | `analyticsData.test.js`: `includeReports: false` không gọi `listReportsByClass` |
| DAT-03 | PASS | Cache cùng key trong `adminDataCache.test.js`; dashboard ấm không gọi lại submission |
| DAT-04 | PASS | Kết quả cũ `discarded`; Spy bỏ callback muộn |
| DAT-05 | PASS | `adminPanelData.test.js` lần refresh sau giữ file `new-file` |
| DAT-06 | PASS | Invalidate lúc request còn chạy thì không ghi cache |
| DAT-07 | PASS | Lỗi `offline` không được giữ; lần sau đọc lại |
| DAT-08 | PASS | Mảng điểm danh rỗng không lấy sessionStorage; học sinh inactive bị loại |
| DAT-09 | PARTIAL | `collectSettledSubmissions` đã có test. Chưa bấm UI Tổng quan |
| DAT-10 | PASS | `reports.service.js` không đổi. Guard xóa vẫn trong suite |
| LIVE-01 | PASS | Đổi `speakerIndex` không gọi lại subscribe participant |
| LIVE-02 | PASS | Đổi session, callback cũ không ghi `STALE` |
| LIVE-03 | PASS | Thêm id thì subscribe lại một lần |
| LIVE-04 | PASS | `useMiniGameAttendance.test.js` |
| LIVE-05 | PARTIAL | Unmount gọi unsub. Chưa tách riêng StrictMode |
| LIVE-06 | PARTIAL | `spy.service.js` và flag không đổi. Chưa bấm lobby/start/join trên trình duyệt |
| LIVE-07 | PASS | `classRoster.test.js`: đúng id thì 1 lần `doc.get`; không trúng id thì 2 `doc.get` và 1 lần scan. Đây là bộ đếm giả lập |
| API-01 | PARTIAL | Validator HTML cũ vẫn trong suite. Chưa gọi function với input sai trên Netlify |
| API-02 | PARTIAL | `functionLog.test.js` vẫn pass. Không có test HTTP mới |
| API-03 | PARTIAL | `drive-complete-submission.js` trả document cũ khi session đã mất và file đã có. Chưa có test handler |
| API-04 | PASS | `rateLimit.test.js`. Không tuyên bố chặn đa instance |
| API-05 | PASS | Commit lỗi thì không gọi `deleteLessonHtmlFile` |
| API-06 | PASS | Đọc lại lỗi hoặc xóa lỗi thì `cleanupPending` chứa `old-file`, save vẫn resolve |
| API-07 | PARTIAL | `lessonEditorSession.test.js`. Catch lưu bài không gọi `setDirty(false)`. Chưa có test component |
| API-08 | PASS | `submissionAdmin.test.js` và `reportDeleteGuard.test.js` trong suite 398. Không sửa cách nhóm theo khóa |
| SEC-01 | PASS | Ma trận trong `ACCESS_AND_BACKUP_AUDIT.md` |
| SEC-02 | PASS | Rules 56/56, file rules không đổi |
| SEC-03 | OPEN | `students` allow get khi `active == true`. `pastCourses` nằm trên document đó. Participant Spy có `isSpy`. Cần duyệt rules riêng. Chặn phát hành, không chặn review diff này |
| SEC-04 | PASS | Audit gate exit 0, 6 moderate, không sửa lockfile |
| BKP-01 | PASS | Trần 500 lớp, 2000 học sinh. Danh sách collection bị bỏ nằm trong payload `omitted` |
| BKP-02 | PASS | `adminBackup.test.js` |
| BKP-03 | PASS | Không có nút restore. Phục hồi vẫn dry-run thủ công theo `docs/RESTORE_BACKUP.md` |
| PERF-01 | PASS | 334.13 kB lên 334.29 kB, dưới 5% |
| PERF-02 | PASS | `dist/index.html` không preload Showdown, Lessons, editor |
| PERF-03 | PASS | Số lần gọi mock ghi trong `BASELINE_AND_PERFORMANCE.md` |
| PERF-04 | PASS | Thống kê bỏ hai nhóm query thừa. Dashboard không thêm query ở đường không đổi |
| PERF-05 | PARTIAL | Fixture 20 id trong unit test. Không có load test |
| REG-01 | PARTIAL | Test roster cổng học sinh nằm trong 398 test. Chưa mở trình duyệt |
| REG-02 | PARTIAL | Save HTML, scope báo cáo và rules đã chạy. Chưa bấm UI |
| REG-03 | NOT RUN | Chưa smoke trình duyệt |
| REG-04 | PASS | lint, test, migration, rules, build, audit đều có exit code ở trên |
| REG-05 | PASS | `git diff --check` exit 0. Cảnh báo lint không tăng. Lockfile không đổi |
| REG-06 | PASS | File này và handoff |

Không có FAIL trong các lệnh đã chạy.
