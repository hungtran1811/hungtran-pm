# Bảo mật và backup

Rules, index và auth không đổi so với `515639a`. `npm run test:rules` 56/56 trên emulator cổng 8085.

## Việc emulator xác nhận

`firestore-rules/student-flows.test.js` dùng context chưa đăng nhập:

- List mọi học sinh `active == true` bị từ chối.
- List học sinh `active == true` theo `classId` của một lớp đang mở thì thành công.
- Client không đọc được `submissions` và phiên upload.

`firestore-rules/spy-flows.test.js`:

- Khách đọc được session Spy của lớp đang mở.
- List cả collection participant bị từ chối.
- `get` một participant của học sinh có mặt thì thành công.

Document học sinh active mang các field hồ sơ, gồm `pastCourses` trong model. `get` một document active không đòi đăng nhập trong `firestore.rules`. Vì vậy người biết id, hoặc list theo mã lớp đang mở, đọc được các field đó.

Participant Spy lưu `isSpy` và `assignedWord` khi ván bắt đầu. Rule `get` không giấu các field này với người có mặt.

Đây là P0 đã xác nhận trên fixture emulator, không dùng dữ liệu lớp thật. Sửa cần đổi rules. V6.3 không được phép tự sửa. Phát hành bị chặn cho đến khi owner chấp nhận ngoại lệ hoặc duyệt bản rules mới.

Không có dấu hiệu nới quyền: file rules không đổi và suite rules vẫn pass.

## Phụ thuộc

`npm run audit:security:gate` exit 0. Sáu lỗ hổng moderate: glob, minimatch, uuid, kéo theo rimraf, google-gax, gaxios. Không chạy `npm audit fix`. Không đổi lockfile.

Rate limit Netlify là `Map` trong một process. Không chặn nhiều instance.

## Backup

Backup JSON có trần 500 lớp và 2000 học sinh. Thiếu chương trình hoặc chạm trần thì `complete` là false. Không gồm báo cáo, bài nộp, Spy, điểm danh, file Drive. Không bấm restore. File vật lý Drive không nằm trong JSON.
