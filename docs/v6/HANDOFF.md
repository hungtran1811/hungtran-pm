# V6 — Bàn giao sau V6.0

Checkpoint: `V6.0B_READY_FOR_REVIEW`.

Branch: `main` local, chưa push commit V6.0.

## Đã xong

Bảo toàn file HTML khi lưu bài, giữ draft khi lưu lỗi, không xóa nhầm khi khóa chưa có mốc, giữ id trong hộp thoại xóa, và đánh dấu đủ file của attempt mới nhất.

## Chưa xong

Hồ sơ học sinh, nhớ lớp khi chuyển trang, xuất báo cáo, nhãn bài giảng, tối ưu query thống kê, backup. Các mục này cần duyệt UI hoặc có thể cần index.

## Rollback

Code: revert commit V6.0 khi đã có. Dữ liệu và file Drive không tự quay lại theo commit. File HTML cũ được giữ đến khi pointer mới đã được đọc lại. Không xóa dữ liệu production để rollback.

## Phê duyệt còn thiếu

- HTML V6 trước khi thêm tab, nút xuất, nhãn card, nút khôi phục nháp.
- `courseRunId`, rules, index, migration.
- Quy tắc reset tiến độ khi một khóa không còn báo cáo nào.
