# Threat model sau V0.2

| Mối đe dọa | Trạng thái |
|---|---|
| Khách đọc full học sinh, lớp, báo cáo | Đóng trên rules emulator: get/list bị từ chối. Admin vẫn đọc được |
| Đọc link và ghi chú qua workspace | Đóng ở DTO: test key không chứa các field đó |
| Mạo danh cùng lớp khi biết tên | Còn. SEC08 không được ghi PASS |
| Vai Spy | Còn trong rules. UI vẫn tắt. Để V0.3 |
| Showdown rules | Còn trong rules. App không gọi. Để V0.3 |
| Lịch sử tên file qua function | Đóng: endpoint trả 403 |
| Quét collection khi mã lớp đúng id | Không thêm lần quét. `class-context` dùng `loadClass`, chỉ quét khi id không khớp |
