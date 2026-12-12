# Kế hoạch kiểm thử V0

Kết quả dưới đây là baseline V0.1. Các ID bảo mật của bản siết rules là NOT RUN vì chưa sửa rules.

| ID | Trạng thái V0.1 | Evidence |
|---|---|---|
| UX01 | NOT RUN | Chưa mở trình duyệt. Source không thêm bước đăng nhập |
| UX02 | NOT RUN | Chưa thử link, reload, mobile, sáng tối |
| UX03 | PARTIAL | `StudentPortal.roster.test.js` có loading, lỗi, đổi lớp. Chưa inactive trên UI |
| UX04 | NOT RUN | Chưa đi learning, project, exam, archived trên UI |
| UX05 | NOT RUN | Chưa gửi báo cáo hay upload trên UI |
| SEC01 | FAIL hiện trạng | Rules và test emulator cho list học sinh active của lớp mở. Chưa có DTO bắt buộc trên UI |
| SEC02 | FAIL hiện trạng | Rules báo cáo không kiểm người gọi. `submissions` client đã bị chặn trong `student-flows.test.js` |
| SEC03 | PARTIAL | Ràng buộc ghi có trong rules và test create báo cáo. Mạo danh cùng lớp vẫn mở, ghi vào quyết định Q1 |
| SEC04 | PARTIAL | Admin route bọc `ProtectedRoute`. Chưa đăng nhập thật trong phiên này |
| SEC05 | PARTIAL | `submitProgressReport` có khóa in-flight và batch. Chưa thử hai tab |
| SEC06 | FAIL hiện trạng | `isSpy` nằm trên participant và test `get` thành công. Chưa có token ván |
| SEC07 | PARTIAL | Validator upload có unit test cũ. Chưa mock lỗi token trong phiên này |
| SEC08 | NOT RUN | Không chạy ba mode App Check. Code mặc định `off` |
| REL01 | NOT RUN | Không backup và không restore |
| PER01 | PARTIAL | Build ra cùng chunk index gzip 50.09 kB. Chưa đo thời gian vào lớp |
| PER02 | NOT RUN | Không Lighthouse |

Cổng lệnh: xem `BASELINE.md`. Pass của `npm run test:rules` xác nhận hành vi rules hiện tại, gồm các ca đang mở dữ liệu.

V0.2 khi được duyệt phải thêm ca âm trên emulator và giữ ca dương của admin. Không xóa assertion để suite vẫn xanh.
