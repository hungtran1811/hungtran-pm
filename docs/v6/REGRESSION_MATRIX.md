# V6 — Ma trận hồi quy sau V6.0

Ngày: 08/12/2026. Không ghi lớp thật.

| ID | Kết quả | Ghi chú |
|---|---|---|
| SAVE-01..03 | PARTIAL | Helper chọn file cũ PASS. Chưa tiêm lỗi Firestore/Drive thật |
| SAVE-07 | PARTIAL | Không lưu khi chương trình chưa tải xong: test cũ PASS. Chưa bấm UI |
| SAVE-09 | PARTIAL | Lỗi lưu không xóa draft trong code. Chưa có test component |
| SCP-01, SCP-02 | PASS | `courseHistory.test.js`: đúng cửa sổ, mốc kết thúc không thuộc khóa cũ |
| SCP-03 | PASS | Thiếu mốc hoặc index sai không trả về mọi bản ghi |
| SCP-04 | PASS | Lớp không có lịch sử khóa vẫn thấy bản ghi của lớp |
| SCP-05 | NOT RUN | Thêm khóa đã học không đụng trong V6.0 |
| RPT-01 | PARTIAL | Danh sách xóa lấy từ scope đã lọc. Chưa chạy UI hai khóa |
| RPT-02 | PARTIAL | Chạm 400 dòng thì không xóa. Chưa có fixture 400 báo cáo |
| RPT-03 | PARTIAL | Đọc `latestReportId` mới trước khi ghi. Chưa có test service với Firestore giả |
| RPT-04 | PARTIAL | Confirm giữ id và hủy nếu bộ lọc đổi. Chưa bấm UI |
| SUB-01, SUB-02, SUB-03 | PASS | Helper attempt PASS trong `submissionAdmin.test.js` |
| SUB-05 | NOT RUN | Không gọi xóa file Drive vật lý của bài nộp |
| HIS, CTX, EXP, ANA, BKP | NOT RUN | Phase sau |
| REG-08 unit | PASS | `npx vitest run` exit 0, 63 file, 369 test. AbortError happy-dom khi teardown là nhiễu cũ |
| REG-08 lint, migration, rules, build, audit | NOT RUN | Không đổi rules. Chưa chạy các lệnh này trong vòng V6.0 |
| REG-07 gzip | NOT RUN | Chưa build lại |
