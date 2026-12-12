# Việc còn mở sau V0.2

| ID | Trạng thái |
|---|---|
| A01 A02 đọc học sinh và báo cáo | Đóng trên rules candidate và emulator. Chưa deploy |
| A03 mạo danh cùng lớp | Còn. Phương án đã duyệt không chặn việc này |
| A04 Spy | Còn trong rules. UI tắt. V0.3 |
| A05 listener full document trên cổng học sinh | Đóng trong `useStudentClassRoster`. Admin vẫn listener đầy đủ |
| A06 lịch sử file | Endpoint khách trả 403. Chưa kiểm ACL Drive thật |
| A07 metadata lớp | DTO không trả `studentAccessCode` và `driveFolderId`. Chưa đối chiếu document production |
| A08 quét collection | Còn khi mã không khớp id. Không thêm index |
| A09 App Check | Vẫn off |
| A10 backup | Chưa đủ để phát hành rules |
| Showdown rules | Còn. App không gọi |
| Trình duyệt UX01 UX03 ADM01 | NOT RUN. Vì vậy checkpoint bị chặn |
