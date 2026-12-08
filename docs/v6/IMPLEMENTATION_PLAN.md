# V6 — Kế hoạch các phase sau

V6.0 dừng ở `V6.0B_READY_FOR_REVIEW`. Không push.

## Đã làm trong V6.0

- Safe-save HTML: không xóa file cũ trước commit.
- Giữ bản sửa trên màn hình khi lưu lỗi.
- Khóa thiếu mốc không còn nuốt mọi báo cáo. Xóa bị chặn.
- Confirm xóa giữ id. Báo cáo mới xen giữa không bị ghi đè.
- Mọi file còn lại của attempt mới nhất cùng buổi được `isLatest`.

## Chưa làm, cần duyệt riêng nếu đụng UI hoặc schema

- V6.1 Hồ sơ học sinh: query và tab. UI sau khi duyệt HTML. Rules không sửa trong phase này nếu chưa có ADR.
- V6.2 Nhớ lớp và buổi giữa các trang. URL rõ ràng thắng sessionStorage.
- V6.3 Copy cũ giữ nguyên. So sánh, CSV và AI-ready chỉ copy tay, sau khi duyệt HTML.
- V6.4 Nhãn trên card bài giảng sau khi duyệt. Không đổi sandbox hay ngưỡng 750 KiB.
- V6.5 Bỏ query thống kê không dùng, generation cho request cũ.
- V6.6 Export JSON read-only và manifest. Không restore, không tải hàng loạt file Drive.
- V6.7 Chỉ khi được yêu cầu kiểm tra phát hành.
