# V0.2 — Student Portal Security

Bản này ghi lại phạm vi owner đã duyệt ngày 12/12/2026. Không sửa lịch sử `docs/v0/` ngoài các quyết định bị thay thế được nêu trong `DECISIONS.md`.

Học sinh vẫn nhập mã hoặc mở link, chọn tên, vào học. Không có bước đăng nhập. Chọn tên không phải danh tính.

Ba tầng: DTO công khai, lệnh server có kiểm scope, và Firestore Rules chặn đọc/ghi thẳng `classes`, `students`, `reports` từ client chưa phải admin.
