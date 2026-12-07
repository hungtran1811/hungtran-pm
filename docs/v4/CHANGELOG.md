# V4 changelog

## V4.0 — 07/12/2026

Checkpoint `V4.0_READY_FOR_REVIEW`.

- Đối chiếu HEAD `cc283bc` với spec và HTML đã duyệt.
- Chưa sửa component, route, schema, rules hay env.
- Thêm tài liệu baseline, findings, ma trận kiểm tra và bản sao reference.
- Không commit, không push, không deploy.

## V4.1 — 07/12/2026

Checkpoint `V4.1_READY_FOR_REVIEW` trên nhánh `v4/ui-polish`.

- Map token sáng/tối và màu trạng thái theo reference đã duyệt.
- Nút, thẻ, ô nhập, nav và ba màn Tổng quan, Lớp, trang chủ học sinh dùng token đó.
- Không đổi route, callback, flag, hero orbit, trường thẻ lớp hay cách vào lớp.

## V4.2 — 07/12/2026

Checkpoint `V4.2_READY_FOR_REVIEW` trên nhánh `v4/ui-polish`.

- Trang Lớp và Tổng quan không gọi lỗi tải là danh sách trống. Bộ lọc không khớp có câu riêng.
- Modal không đóng bằng nền hoặc Escape khi đang lưu.
- Lưu buổi và thêm khóa đã học chặn cú bấm thứ hai.
- Phiên làm việc nhớ tab, môn, ô tìm lớp và lớp ở ô Đổi buổi. Đăng xuất thì xóa.

## V4.3 — 07/12/2026

Checkpoint `V4.3_READY_FOR_REVIEW` trên nhánh `v4/ui-polish`.

- Cache admin tách theo học sinh active hoặc tất cả, không giữ bản lỗi, xóa khi đăng xuất.
- Danh sách lớp cho báo cáo không kéo theo học sinh.
- Cổng học sinh nghe roster riêng, không đọc lại khi document lớp đổi buổi.
- Cache tỷ lệ file gồm số buổi. Mở buổi mới thì xóa cache.
- Trang đầu không preload CodeMirror. Gzip initial JS từ 484.18 kB xuống 332.53 kB.

## Rà V4.1 và V4.2 — 07/12/2026

- Ghi `docs/v4/V4.1_V4.2_REVIEW.md`.
- Modal, trạng thái trống, tab lớp và chip buổi dùng token. Nút Vào bài học cao 40px.
- Chặn gửi đôi form lớp, học sinh, bài giảng và chương trình. Lỗi listener lớp hiện cả khi danh sách đã có.

## V4.5 — 07/12/2026

Checkpoint `V4.5_READY_FOR_RELEASE_DECISION` trên nhánh `v4/ui-polish`. Chưa commit, chưa push, chưa deploy.

- Lint 0 lỗi, 837 cảnh báo có sẵn. Test 353/353. Migration 40/40. Build và audit high pass. Rules 56/56 trên cổng 8095. Cổng 8085 vẫn bị PID 4 giữ.
- JS preload 1071.28 kB raw, 332.53 kB gzip. Không có editor trong trang đầu.
- Smoke chỉ xem không tràn ở các cỡ đã mở. Không chạy thao tác ghi tiến độ học sinh thật.
