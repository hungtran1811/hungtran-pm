# V4.0 Regression matrix

Baseline trước khi sửa UI. Chưa có patch V4.1 nên cột này ghi trạng thái hiện tại, không phải kết quả sau khi polish.

| Luồng | Cách kiểm | Kỳ vọng | Trạng thái |
|---|---|---|---|
| Lint | `npm run lint` | Exit 0 | PASS, 834 warnings có sẵn |
| Unit | `npm test` | 340 tests | PASS |
| Migration lib | `npm run test:migration` | Không ghi Firestore | PASS 40/40 |
| Rules | `npm run test:rules` | Emulator cổng 8085 | FAIL môi trường, cổng bị PID 4 |
| Rules cổng 8095 | Config tạm, không sửa repo | 56 tests | PASS |
| Build analyze | `npm run build:analyze` | Ra chunk và stats | PASS |
| Audit high/critical | `npm run audit:security:gate` | Exit 0 | PASS, còn moderate |
| Nhập mã lớp | `/` local, không gửi mã | Form, nút tắt khi trống, theme | PASS quan sát |
| Mã sai / alias / chọn tên | Cần lớp test | Không thêm bước | NOT RUN |
| Tổng quan KPI, đổi buổi | Cần phiên quản trị và dữ liệu test | Công thức cũ | NOT RUN. Ảnh live không lưu |
| Thẻ lớp, thêm khóa đã học | Cần phiên quản trị | CRUD và lịch sử không đổi | NOT RUN |
| Bài học hiện tại và khóa cũ | Cần lớp test | Tab bài học mở buổi hiện tại | NOT RUN |
| Nộp bài, game, trình chiếu | Cần lớp và phiên | Không đổi luật chơi | NOT RUN |
| Lighthouse, read count | Công cụ hoặc fixture | Có số đo | NOT RUN |
| 1024, 320, 700/701 | Chưa đặt viewport | Không tràn | NOT RUN |
| Keyboard và contrast đo máy | Chưa chạy | AA cho chữ thường | NOT RUN |

Trước release V4.5, các dòng NOT RUN của luồng giáo viên và học sinh phải chạy trên dữ liệu test, không dùng lớp đang dạy.

## V4.5.1 — 08/12/2026

Hotfix ổn định trên `d69fbb2`. Không đổi layout, luật chơi, schema, rules, flag hay env.

| Luồng | Cách kiểm | Kỳ vọng | Trạng thái |
|---|---|---|---|
| Roster không mất khi đổi query | `StudentPortal.roster.test.js`: vào game, thoát game | Tên còn, listener không gọi lại | PASS |
| Đổi buổi | Cùng file, snapshot lớp lần hai | Không subscribe roster thêm | PASS |
| Đổi lớp và callback cũ | Cùng file | Không hiện tên lớp cũ; đang tải không hiện "Chưa có học sinh" | PASS |
| Roster lỗi và thử lại | Cùng file | Câu lỗi riêng, thử lại ra tên | PASS |
| Chọn tên và đổi học sinh | Cùng file, không ghi Firestore | Lời chào đổi theo tên | PASS |
| Cache invalidate / logout khi request chưa xong | `adminDataCache.test.js` | Request cũ không ghi cache | PASS |
| Force refresh và hoàn thành sai thứ tự | Cùng file | Bản mới hơn được giữ | PASS |
| Request lỗi rồi thử lại | Cùng file | Lỗi không bị cache, lần sau có dữ liệu | PASS |
| Cache active và all | Cùng file, hai request song song | Hai danh sách học sinh khác nhau | PASS |
| Tổng quan lỗi khi đã có số liệu | Đọc `Dashboard.jsx` | Giữ mảng cũ, có banner | PASS đối chiếu code. Chưa bấm Làm mới trên lớp thật |
| Lint | `npm run lint` | 0 lỗi | PASS, 836 cảnh báo. Baseline 834. Hai cảnh báo mới là JSX false positive |
| Unit | `npm test` | Test cũ và mới | PASS 365/365 |
| Migration | `npm run test:migration` | Không ghi production | PASS 40/40 dry-run |
| Rules | Không sửa `firestore.rules` | Không chạy lại | NOT RUN vòng này. Lần trước 56/56 trên cổng 8095 |
| JS preload | `npm run build:analyze` | Gần 332.53 kB gzip, không có editor | PASS, 1072.81 kB raw, 332.95 kB gzip |
| Read billing của roster listener | Không có fixture lớp trên emulator | Không công bố số document | NOT RUN |
