# V5 changelog

## V5.0 — 08/12/2026

Checkpoint `V5.0_READY_FOR_REVIEW`.

Baseline đọc code: `0374d21aa8f09c7754cf9cd085a4de23ffef15da`.

- Audit chức năng, bản đồ chức năng, sổ issue, kế hoạch sửa và ma trận hồi quy nằm trong `docs/v5/`.
- Không đổi schema, rules, flag, env.
- Chạy lại 4 file test của hotfix V4.5.1 và helper khóa/báo cáo: 27/27 PASS.
- Chưa tái hiện các issue P0 và P1 trên UI. Chúng chỉ được xác nhận bằng đọc code, trừ cơ chế điền câu khó khăn mặc định đã có test sẵn.

## V5.0 — sửa sau audit, cùng ngày

Owner yêu cầu triển khai các đợt đã đề xuất và đẩy lên main. Chưa có lệnh deploy riêng.

- Bài giảng chỉ lưu vào chương trình đã tải xong. Đổi chương trình khi còn sửa chưa lưu thì hỏi. Đang tải hoặc đang lưu thì không đổi. Lưu lỗi thì tải lại chương trình đó.
- Xóa báo cáo và xóa cả buổi chỉ dùng danh sách đã lọc theo khóa. Không còn báo cáo cũ hơn trong danh sách đã tải thì báo là tiến độ chưa được tính lại, không lấy khóa khác.
- Xóa nhiều file Drive thì gán lại `isLatest` cho file còn lại cùng buổi.
- Điểm danh rỗng là không ai có mặt. Chưa có document mới dùng bản session. Lỗi đọc không bị nuốt. Đổi lớp thì không giữ tên lớp cũ.
- Thống kê đếm đúng `STATUSES`. Câu "Chưa có khó khăn gì" không còn kéo badge cần hỗ trợ.
- Làm mới bài nộp dùng cùng số phiên với lần tải. Lỗi làm mới giữ bảng cũ.

Chưa làm ANL-03, ANL-04, ANL-05, HIS-01, RPT-04, SUB-03. Chưa bấm các luồng này trên lớp thật. `npm test`: 371/371 PASS.
