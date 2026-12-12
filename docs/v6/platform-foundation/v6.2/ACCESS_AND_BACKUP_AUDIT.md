# V6.2 — Truy cập và backup

Không đổi `firestore.rules`, index, auth, hay ACL Drive. Bằng chứng rules: `npm run test:rules` 56/56 trên emulator cổng 8085. Không thử production.

## Ai được đọc gì

| Dữ liệu | Khách / học sinh không tài khoản | Admin | Server |
|---|---|---|---|
| Lớp không ẩn, trạng thái mở cổng | Đọc được theo rule lớp | Đọc/ghi | Function dùng Admin SDK |
| Học sinh `active == true` | `get` một document nếu biết id. `list` khi lớp không ẩn và trạng thái active, completed hoặc archived | Đọc/ghi | Function roster |
| Học sinh inactive | Không | Đọc/ghi | |
| Báo cáo tiến độ | Đọc khi đúng học sinh active trong lớp còn xem được | Đọc/ghi | |
| Bài nộp Drive metadata `submissions` | Không đọc từ client | Đọc/ghi | Function complete |
| Phiên upload | Không | Không từ client | Function |
| Spy session của lớp đang mở | Đọc session. `get` participant nếu id nằm trong `presentStudentIds` | Đầy đủ | |
| Spy votes | `list` khi session đọc được | Đầy đủ | |
| Backup JSON | Không | Admin đã đăng nhập, tải trên máy | Không gửi đi đâu |

`pastCourses` nằm trên document học sinh (`src/models/index.js`). Vì `get` học sinh active không đòi đăng nhập, trường này đi cùng document. Đây là hệ quả của cổng vào bằng mã lớp, không phải lỗ hổng mới phát sinh trong V6.2.

Participant Spy lưu `isSpy` và `assignedWord` (`spy.service.js`). Rule cho học sinh có mặt `get` participant của người có mặt. Muốn giấu vai trò ở server phải đổi rules hoặc tách document. Chưa làm.

Đề xuất khi được duyệt riêng: siết `get` học sinh theo mã lớp đang mở và bỏ field vai trò khỏi document client được đọc. Không làm trong V6.2.

## Backup

File `hungtran-pm-admin-backup-v1` từ Cài đặt gồm lớp (tối đa 500), học sinh (tối đa 2000) và chương trình nếu đọc được.

Không gồm báo cáo, bài nộp, phản hồi, Spy, điểm danh, hay file Drive. Đó là metadata Firestore, không phải file vật lý.

Nếu một chương trình lỗi, hoặc số bản ghi chạm trần, `complete` là false và toast báo lỗi. File vẫn tải để đối chiếu, không được coi là backup đủ. Test: `src/lib/adminBackup.test.js`.

Phục hồi vẫn là thủ công, dry-run, không có nút import. Xem `docs/RESTORE_BACKUP.md`.

## Rate limit

`netlify/functions/_lib/rateLimit.js` dùng `Map` trong một process. Không chặn được nhiều instance. Test chỉ chứng minh bộ đếm theo key trong process đó.
