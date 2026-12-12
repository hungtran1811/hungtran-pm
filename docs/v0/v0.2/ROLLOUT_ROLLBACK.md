# Rollout và rollback

Không deploy trong V0.2. Firebase và Netlify là hai lần phát hành riêng.

## Thứ tự khi được duyệt sau này

1. Backup `students`, `reports`, `classes` ra nơi riêng. Bản JSON hiện tại không đủ reports.
2. Deploy function mới trước. Client mới chạy được khi rules cũ vẫn cho đọc thẳng.
3. Deploy client.
4. Siết rules đã có trên nhánh này. Tab cũ sẽ lỗi đọc Firestore cho đến khi tải lại client mới. Không mở lại rules công khai làm rollback mặc định.
5. Nếu client lỗi, sửa client hoặc tắt thao tác nhạy cảm, vẫn cho vào bài học.

## Diễn tập

Rules emulator cổng 8095 đã chạy 56 test, gồm khách bị từ chối và admin được đọc. Không restore lên project thật.

## Rollback code

Revert nhánh `cursor/v0-2-student-portal-security`. Không đụng dữ liệu production vì checkpoint này không ghi ra ngoài.
