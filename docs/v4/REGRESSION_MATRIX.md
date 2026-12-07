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
