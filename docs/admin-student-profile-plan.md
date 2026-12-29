# Kế hoạch Student Profile trong Admin

## Mục tiêu

Cho phép giáo viên mở một hồ sơ học sinh độc lập từ danh sách Học sinh, Báo cáo và Dashboard. Hồ sơ cần trả lời nhanh học sinh đang ở lớp nào, tiến độ ra sao, đã mở bài nào, báo cáo/file có trạng thái gì và từng học khóa nào.

## Hiện trạng có thể tái sử dụng

- `StudentHistoryModal` đã có các nhóm tổng quan, báo cáo, bài nộp, hoạt động bài giảng và khóa đã học.
- `buildStudentAdminSummary` trong `src/lib/adminReporting.js` đã chuẩn hóa trạng thái báo cáo, file và độ phủ bài giảng.
- Các service hiện có đủ dữ liệu cho học sinh, báo cáo, file Drive, bài giảng và khóa học.

## Phase 1 — Route và khung hồ sơ

Thêm route `/admin/students/:studentId` và giữ query `class`, `course`, `review` khi quay lại danh sách.

Header hồ sơ hiển thị tên, lớp, môn/khóa hiện tại, trạng thái active, giai đoạn, tiến độ và buổi hiện tại trên tổng số buổi.

Các CTA chính gồm quay lại danh sách, mở báo cáo của lớp và chỉnh thông tin học sinh.

## Phase 2 — Nội dung hồ sơ

Tách phần tải dữ liệu dùng chung khỏi `StudentHistoryModal` thành hook hoặc data adapter có phạm vi `studentId` và `classCode`.

Các tab hồ sơ gồm:

1. Tổng quan và khó khăn hiện tại.
2. Báo cáo tiến độ, hiển thị `Đã nộp`, `Chưa có`, `Cũ` hoặc `Chưa xác minh`.
3. Bài giảng đã mở. Chỉ mô tả hoạt động đã mở bài, không suy diễn thành hoàn thành.
4. Bài nộp và liên kết sản phẩm.
5. Khóa đã học từ `pastCourses` và lịch sử khóa của lớp.

## Phase 3 — Liên kết từ dashboard

Thêm liên kết hồ sơ vào hàng học sinh trong Students, Reports và work queue của Dashboard. Khi mở hồ sơ phải giữ bộ lọc đang dùng và khi quay lại phải khôi phục đúng ngữ cảnh.

## Quy tắc dữ liệu và bảo mật

- Mọi truy vấn hồ sơ phải giới hạn theo `studentId` và lớp hiện tại.
- Không đọc dữ liệu học sinh bằng đường dẫn công khai mới.
- Dùng cùng một nguồn trạng thái `adminReporting` cho báo cáo, file và bài giảng.
- Có trạng thái loading, lỗi và rỗng cho từng tab.
- Không thêm ghi chú, tag hoặc workflow follow-up trong Phase 1.

## Tiêu chí nghiệm thu

- Mở được hồ sơ từ cả ba điểm vào và có URL deep-link ổn định.
- Chuyển tab không tải lại toàn bộ trang và không mất bộ lọc lớp/khóa.
- Hồ sơ hiển thị đúng dữ liệu khóa hiện tại, lịch sử khóa, báo cáo, file và hoạt động bài giảng.
- Học sinh inactive vẫn xem được lịch sử, không xuất hiện như học sinh đang hoạt động.
- Không làm thay đổi luồng Student Portal hoặc quyền Firestore hiện tại.
