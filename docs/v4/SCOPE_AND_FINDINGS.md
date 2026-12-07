# V4.0 Scope and findings

**Checkpoint:** `V4.0_READY_FOR_REVIEW`  
**HEAD:** `cc283bc6471753409f01c1ab8c178b42dbc70f3b`

Source là sự thật về nghiệp vụ. HTML đã duyệt chỉ là tham chiếu visual. Khác layout hoặc chức năng thì giữ source.

## Inventory đang chạy

Học sinh: `/` nhập mã lớp, `/c/:classCode` chọn tên, trang chủ, `learn`, `project`, `lessons`, `history/:courseIndex`, `submit`. Không PIN.

Giáo viên: header ngang và bottom nav mobile trong `src/ui/components/AppShell.jsx`. Mục: Tổng quan, Lớp & bài giảng, Học sinh, Báo cáo, Mini game. Thống kê và Cài đặt nằm trong menu tài khoản.

Flags trong `src/config/features.js`: Showdown tắt, Spy bật, nộp code tắt, Drive submission bật, phản hồi buổi học tắt, báo cáo tiến độ bật, tài nguyên bài giảng bật, HTML Drive bật.

`Thêm khóa đã học` gọi `addStudiedCourse`. `switchClassCourse` vẫn còn trong `src/services/classes.service.js` nhưng không có nút trên UI. V4 không được gọi hàm đó.

## Khác biệt HTML và source — giữ source

| Điểm | HTML | Source | Quyết định |
|---|---|---|---|
| Logo | Chữ `hP` | `BrandLogo` | Giữ logo thật |
| Thanh preview và nút demo | Có | Không | Không copy |
| Chi tiết lớp | Nút riêng | Thân thẻ là nút, `Classes.jsx` khoảng dòng 649 | Giữ cách bấm hiện tại |
| Hiểu bài TB | Luôn hiện | Chỉ khi `FEATURE_KNOWLEDGE_FEEDBACK_ENABLED`, `Classes.jsx:591` | Flag đang tắt, giữ điều kiện |
| Hero học sinh | Khối phẳng | Orbit CSS, `src/index.css:225` và animation trong `no-preference` ở dòng 305 | Giữ orbit |
| Đổi buổi | Có | Có, `Dashboard.jsx` và `ClassOpsBoard` | Giữ |
| Tìm lớp | Luôn hiện | Luôn hiện, `Classes.jsx:224` | Đã khớp |
| Theme học sinh | Có trên header | `StudentShell.jsx:103` | Đã khớp |
| Dữ liệu | DEMO | Firestore | Không copy mock |

## Findings còn tại HEAD

| ID | Mức | Evidence | Đề xuất | Phase |
|---|---|---|---|---|
| UI-01 | Trung bình | Token lệch reference: `--color-muted` là `#777e98` tại `src/index.css:9`, reference `#626B85`. Dark body dùng `slate-950`, `.card` dark dùng `slate-900` tại dòng 45–47 và 383, không phải `#101322` / `#181D30`. | Chỉ map token và class dùng chung. Không đụng CSS trong iframe bài giảng. | V4.1 |
| UI-02 | Thấp | `Button` size `sm` là `py-1.5 text-xs`, `src/ui/components/Button.jsx:15`. Thấp hơn mục tiêu chạm 44px. | Tăng vùng bấm của biến thể nhỏ nếu không đổi callback. | V4.1 |
| UI-03 | Thấp | Tổng quan có 4 KPI khi Drive bật, `Dashboard.jsx:251-253`, công thức `computeOpsKpis` tại `src/lib/dashboardStats.js:254`. | Chỉ sửa class trình bày. Không đổi công thức. | V4.1 |
| UI-04 | Thấp | Thẻ lớp còn đủ trường và hai nút Thêm khóa đã học / Hoàn thành, `Classes.jsx:580-663`. | Polish viền, khoảng cách, trạng thái. Giữ trường và hành động. | V4.1 |
| UI-05 | Thấp | Trang chủ học sinh có hero, CTA, 3 thẻ, hành trình, dự án, khóa đã học. | Polish khối có sẵn. Không bỏ orbit, không thêm bước vào lớp. | V4.1 |
| PERF-01 | Trung bình | `fetchAdminBaseData` cache một object, không đưa `activeStudentsOnly` vào key, `src/lib/adminDataCache.js:6-25`. Caller hiện chỉ dùng mặc định `true`. `logout()` tại `src/services/auth.service.js:48` không xóa cache. | Key theo biến thể, xóa khi đăng xuất, dedupe request đang bay. Có test. | V4.3 |
| PERF-02 | Trung bình | `loadAdminClasses` gọi `fetchAdminBaseData`, nên vẫn đọc học sinh, `src/lib/adminPanelData.js:25-27`. Reports, Submissions, Feedback dùng hàm này. | Tách đọc lớp. Giữ contract trả về mảng lớp. | V4.3 |
| PERF-03 | Thấp, chờ | `listStudentsByClassCodes` query `classId in` rồi lọc `active` ở client, `src/services/students.service.js:53-70`. Query một lớp đã lọc `active` ở dòng 34–38. | Không đổi trong V4.1. Chỉ đẩy filter xuống query nếu index hiện có là đủ. Không tự thêm index. | V4.3 hoặc riêng |
| PERF-04 | Trung bình | Callback snapshot lớp gọi `listRosterForClass` mỗi lần document lớp đổi, `StudentPortal.jsx:136-145`. Đổi buổi làm đọc lại roster. Có cờ `cancelled` khi unmount. | Tách roster khỏi lần đổi session nếu thành viên không đổi. | V4.3 |
| PERF-05 | Thấp | `fetchLessonHtml` đã cache theo program, lesson, part, file và `updatedAt`, `lessonHtmlDrive.service.js:127-153`. `LessonsView.jsx:749-763` bỏ qua hydrate nếu part đã có và revision không đổi. | Chưa thấy fetch lặp vô điều kiện. Không sửa ở V4.1. Đo lại nếu V4.3 đụng file này. | Để sau, trừ khi đo thấy lặp |
| PERF-06 | Trung bình | Cache dashboard chỉ key theo mã lớp active, `adminPanelData.js:73-114`, không có số buổi. `openThroughSession` đổi buổi mà không gọi `invalidateAdminSnapshots`, `Classes.jsx:341-355`. Đường Làm mới và lưu buổi trên Tổng quan thì có xóa cache, `Dashboard.jsx:245-256`. Fan-out phản hồi bị chặn vì flag tắt, `Classes.jsx:173-176`. | Khi đổi buổi từ thẻ lớp, cache tỷ lệ file có thể giữ buổi cũ tối đa 90 giây. Sửa key hoặc invalidate. Không cắt dữ liệu. | V4.3 |
| PERF-07 | Cao với chi phí tải | Entry import tĩnh `editor-*.js` 474.77 kB / 158.36 kB gzip. File chunk bắt đầu bằng runtime React (`react.transitional.element`) rồi tới code CodeMirror. `vendor-*.js` cũng import chunk này. `vite.config.js:103-109` xếp mọi id chứa `codemirror` vào chunk `editor` trước khi xét vendor. CodeMirror chỉ được `CodeEditor.jsx` dùng, và chỉ Showdown dùng editor đó. Flag Showdown đang tắt. | Tách editor khỏi critical path. Không bật Showdown. Đo lại initial gzip. | V4.3 |
| PERF-08 | Thấp | `index.css` 34.402 byte. Animation hero nằm trong `prefers-reduced-motion: no-preference`, dòng 305. | Không xóa animation. Chỉ bỏ selector chứng minh được là không dùng. | V4.3, sau UI |
| SEC-01 | Riêng, không sửa | `firestore.rules:871-876`: `get` học sinh active không cần đăng nhập; `list` còn cần lớp visible. Model học sinh có link dự án và `pastCourses.links`, `src/models/index.js:73-99`. | Không đổi rules, không thêm PIN. Đây là rủi ro quyền riêng tư đã biết, chưa phải bằng chứng rò rỉ. | Ngoài V4, chờ quyết định |

## Kế hoạch V4.1 chờ duyệt

Chỉ polish visual. Không đụng cache, rules, hero orbit, trường trên thẻ lớp, hay cơ chế mã lớp và chọn tên.

Nhánh đề xuất khi được phép: `v4/ui-polish`. Chưa tạo. Không push.

File dự kiến:

- `src/index.css`: muted, nền dark của canvas/card, `.card`, `.surface-hover`, `.input-base`
- `src/ui/components/Button.jsx`, `Badge.jsx`, `Field.jsx`
- `src/ui/components/AppShell.jsx`, `src/pages/student/StudentShell.jsx`, `StudentBottomNav.jsx`
- `src/pages/admin/Dashboard.jsx`, `src/ui/components/ClassOpsBoard.jsx`
- `src/pages/admin/Classes.jsx` phần class của thẻ
- `src/pages/student/StudentPortal.jsx` phần trang chủ, `src/pages/Home.jsx` phần form

Acceptance: callback, route, query, flag và công thức KPI không đổi. `npm test`, lint và build pass. Ảnh trước/sau của cổng lớp; Tổng quan, Lớp và trang học sinh chỉ chụp khi có dữ liệu test hoặc owner đang xem, không lưu mã lớp thật.

Rollback: revert đúng diff V4.1. Không reset dữ liệu.

UI-06 đến UI-08, UX-01 đến UX-05 và PERF-01 đến PERF-08 không nằm trong diff này.

## Đã không còn là việc V4

- PIN và Up Level đã gỡ khỏi UI. Không đưa lại.
- App Check mặc định không enforce. Không bật trong V4.
- Coding Showdown và phản hồi buổi học đang tắt. Không bật để “có hoạt động mới”.
