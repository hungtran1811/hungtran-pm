# V6 changelog

## V6.0 — 08/12/2026

Checkpoint `V6.0B_READY_FOR_REVIEW`.

Làm trên baseline `6418b51`. Chưa push, chưa deploy.

- File HTML bài giảng cũ không bị xóa trước khi Firestore commit. Dọn file lỗi thì vẫn báo đã lưu.
- Lưu bài lỗi không tải đè bản đang sửa.
- Nhiều khóa mà thiếu mốc thời gian không còn bị xem là toàn bộ báo cáo. Không xóa theo khóa chưa xác định.
- Cửa sổ khóa là `[start, end)`.
- Hộp thoại xóa giữ id đã mở. Đổi bộ lọc thì phải xác nhận lại. Báo cáo mới xen giữa không bị ghi đè.
- Mọi file còn lại của attempt mới nhất, cùng học sinh và cùng buổi, là bản mới nhất.

`npx vitest run`: exit 0, 369 test. Chưa chạy lint, migration, rules, build.

Chưa làm V6.1 đến V6.7. HTML minh họa chưa đưa vào app. Không thêm schema, rules hay index.
