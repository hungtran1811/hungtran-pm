# Starter package V6

1. Copy thư mục `v6_starter/` (nội dung các file, không lồng thêm thư mục) vào `docs/v6/reference/` của repository.
2. Mở `hungtranPM_V6_Incremental_UI.html` bằng trình duyệt, xem các khối bổ sung dự kiến. Giữ V4 reference hiện có trong repo. HTML V6 chưa được duyệt; Agent không copy vào production.
3. Gửi nội dung `PROMPT_hungtranPM_V6.md` cho Agent, hoặc prompt khởi động ngắn trong cuộc trò chuyện.
4. Agent bắt đầu V6.0A và fix V6.0B an toàn, báo checkpoint. Duyệt riêng thay đổi lớn về UI, schema/rules/index, migration và release.

- SPEC: đặc tả đầy đủ, phạm vi và quy tắc nghiệp vụ.
- ACCEPTANCE_MATRIX: kịch bản nghiệm thu, tất cả chưa chạy.
- HTML: visual reference bổ sung, dữ liệu giả, không kết nối backend.
- PROMPT: instruction thực thi; không chỉ lên kế hoạch rồi dừng.

Baseline tham chiếu 6418b51; xác minh HEAD khi bắt đầu. Không có source production nào bị thay đổi bởi việc tạo package này.
