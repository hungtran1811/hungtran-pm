# Kết quả kiểm thử V0.1

Ngày 12/12/2026.

| Mốc | SHA / kết quả |
|---|---|
| Baseline `main` | `cc4dde30e594da64ccdefc4740aa7795e7df759c` |
| Trên baseline, trước khi gỡ Showdown | lint 0 lỗi / 839 cảnh báo, 398 unit test, migration 40/40, rules 56/56, build exit 0, audit gate exit 0 với 6 moderate |
| Candidate | `2075f1ba44e747990f2d3aad74ffc76c4227d7b2` trên `cursor/v0-1-foundation-review`. App đã gỡ Showdown và tắt cờ Spy. `firestore.rules` và `firestore.indexes.json` không đổi so với baseline |
| Unit trên candidate | 71 file, 392 test, exit 0. Ít hơn 6 test vì đã xóa `showdownSessionContract.test.js` |
| Rules trên candidate | 56/56, exit 0, emulator cổng 8085. Suite vẫn pass vì rules không đổi, gồm ca list học sinh active khi chưa đăng nhập |
| Lockfile | Đã gỡ `@codemirror/lang-python`, `@codemirror/theme-one-dark`, `@uiw/react-codemirror` |

AbortError happy-dom lúc teardown CSS là nhiễu cũ. Không chạy trình duyệt. Không đọc production.

## Acceptance V0.1

| ID | Trạng thái | Ghi chú |
|---|---|---|
| UX01 | NOT RUN | Chưa mở trình duyệt. Source không thêm bước đăng nhập |
| UX02 | NOT RUN | Chưa thử link, reload, mobile, sáng tối |
| UX03 | PARTIAL | Roster test có loading, lỗi, đổi lớp. Chưa inactive trên UI |
| UX04 | NOT RUN | Chưa đi các phase trên UI |
| UX05 | NOT RUN | Chưa gửi báo cáo hay upload trên UI |
| SEC01 | FAIL hiện trạng | Rules vẫn cho đọc học sinh active. DTO chưa gắn vào UI. Đây là việc V0.2 sau khi duyệt |
| SEC02 | FAIL hiện trạng | Đọc báo cáo không kiểm người gọi. Client không đọc được `submissions` |
| SEC03 | PARTIAL | Khác lớp và field lạ có ràng buộc. Mạo danh cùng lớp được phương án A chấp nhận |
| SEC04 | PARTIAL | Route admin có `ProtectedRoute`. Chưa đăng nhập trong phiên này |
| SEC05 | PARTIAL | Batch báo cáo và khóa in-flight còn trong code. Chưa thử hai tab |
| SEC06 | FAIL hiện trạng | Spy tắt trên UI. `isSpy` vẫn nằm trên participant trong rules |
| SEC07 | PARTIAL | Validator upload có test cũ. Chưa tiêm lỗi token mới |
| SEC08 | NOT RUN | Không chạy ba mode App Check |
| REL01 | NOT RUN | Không backup, không restore |
| PER01 | PARTIAL | Build sau khi gỡ Showdown không còn chunk Showdown và không preload Spy. Chưa đo thời gian vào lớp |
| PER02 | NOT RUN | Không Lighthouse |

Pass của rules không có nghĩa lỗ hổng đã đóng.
