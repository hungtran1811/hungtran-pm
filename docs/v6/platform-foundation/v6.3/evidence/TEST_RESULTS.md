# V6.3 test results

SHA kiểm thử: `9fecf58`. Không có sửa source sau các lệnh này.

## Cổng lệnh

Xem `evidence/BASELINE.md`. Tất cả exit 0.

## 42 kịch bản

| ID | Trạng thái | Cách kiểm |
|---|---|---|
| BAS-01 | PASS | `git log` thấy 6a7036d, fc1d53f, 9fecf58. Worktree code sạch |
| BAS-02 | PASS | Mock và emulator. `npm ci` không chạy lại |
| BAS-03 | PASS | Bảng lệnh trong BASELINE |
| BAS-04 | PASS | Diff contract rỗng từ 515639a |
| ADM-01 | PARTIAL | Test cache/race pass. Chưa mở Dashboard |
| ADM-02 | NOT RUN | Chưa gửi form lớp |
| ADM-03 | PARTIAL | UI gọi `addStudiedCourse`. `switchClassCourse` không có caller. Chưa mở modal |
| ADM-04 | PASS | `courseHistory.test.js` cửa sổ khóa và mốc thiếu |
| ADM-05 | PARTIAL | Guard confirm và trần cắt danh sách có test. Chưa chen báo cáo mới trên UI |
| ADM-06 | PASS | `submissionAdmin.test.js` |
| ADM-07 | NOT RUN | Chưa copy báo cáo hay mở Cài đặt trên trình duyệt |
| CUR-01 | PARTIAL | `lessonEditorSession.test.js`. Chưa render editor |
| CUR-02 | PARTIAL | Catch lưu bài không xóa dirty trong source. Chưa reload preview |
| CUR-03 | PASS | `curriculumSaveOrder.test.js` |
| CUR-04 | PARTIAL | `LessonContent.test.js` sandbox không `allow-scripts`. Chưa import file trên UI |
| STU-01 | PARTIAL | Test mã lớp và roster. Chưa gõ mã trên trình duyệt |
| STU-02 | PARTIAL | Roster test gồm loading, lỗi và đổi lớp. Chưa có case học sinh inactive |
| STU-03 | NOT RUN | Chưa reload và back/forward |
| STU-04 | NOT RUN | Chưa mở route learn/project/history/submit trực tiếp |
| STU-05 | NOT RUN | Chưa gửi báo cáo hay upload trên UI |
| STU-06 | PARTIAL | `LessonsView.test.js` auto-open resume |
| GAM-01 | PASS | `useMiniGameAttendance.test.js` |
| GAM-02 | NOT RUN | Chưa chơi 4 game local. Showdown vẫn tắt trong `features.js` |
| GAM-03 | PARTIAL | Listener Spy có test. Chưa chạy lobby đến finish |
| GAM-04 | PARTIAL | 20 id trong một process happy-dom, không phải 20 máy |
| REL-01 | PASS | `adminDataCache.test.js`, `adminPanelData.test.js`, Spy callback muộn |
| REL-02 | PARTIAL | Lỗi không được cache. Chưa mở nhiều tab hay rút mạng |
| SEC-01 | PARTIAL | Rules 56/56 và không đổi file rules. Chưa bấm route cấm |
| SEC-02 | FAIL | Emulator xác nhận khách đọc được học sinh active của lớp đang mở. Participant Spy đọc được khi có mặt. Cần duyệt rules |
| SEC-03 | PASS | Audit 6 moderate. Rate limit là Map một process. Không sửa lockfile |
| BKP-01 | PASS | `adminBackup.test.js` |
| BKP-02 | PASS | Kế hoạch rollback trong RELEASE_CHECKLIST. Không restore |
| PER-01 | PASS | Gzip preload 334.29 kB, bằng đúng build V6.2 vì source không đổi |
| PER-02 | PASS | `dist/index.html` không preload Showdown, Lessons, editor |
| PER-03 | PASS | Số lần gọi mock giữ nguyên so với V6.2. Không phải billed reads |
| PER-04 | NOT RUN | Không chạy Lighthouse |
| UX-01 | NOT RUN | Không mở viewport thật |
| UX-02 | PARTIAL | `Modal.test.js` có Escape. Chưa duyệt sáng/tối toàn trang |
| END-01 | PASS | Sáu lệnh exit 0 |
| END-02 | PASS | 115 dòng carryover đã điền. Không nâng NOT RUN thành PASS |
| END-03 | FAIL | Còn P0 SEC-02 chưa được owner cho ngoại lệ |
| END-04 | PASS | Trạng thái checkpoint là REVIEW_BLOCKED, không ghi READY và không bắt đầu V7 |

Tổng 42: PASS 18, PARTIAL 14, NOT RUN 8, FAIL 2. Các mục V6.1 từng NOT RUN vẫn NOT RUN nếu phiên này không chạy thêm thao tác đó.

## Carryover 115

PASS 59, PARTIAL 36, NOT RUN 19, FAIL 1. FAIL là V6.2 SEC-03, cùng nội dung với SEC-02 của ma trận này. Chi tiết trong CSV.
