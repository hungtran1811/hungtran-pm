# Ghi chú phát hành V4

Nhánh `v4/ui-polish`, chưa commit, chưa push, chưa deploy. Học sinh vẫn vào bằng mã lớp và chọn tên. Không có PIN mới.

## Có trong bản này

- Giao diện dùng token đã duyệt: nền, thẻ, chữ phụ, trạng thái. Hero orbit và các trường trên thẻ lớp giữ nguyên.
- Form lớp, học sinh, chương trình và hộp xác nhận không đóng khi đang lưu. Lưu buổi, thêm khóa, lưu bài giảng không gửi hai lần.
- Trang Lớp nhớ tab, môn và ô tìm trong phiên. Ô Đổi buổi nhớ lớp còn đang hoạt động. Đăng xuất thì xóa các nhớ này.
- Trang đầu không preload CodeMirror. JS preload đo lại ngày 07/12/2026: **1071.28 kB raw, 332.53 kB gzip**. So với V4.3 (1071.35 / 332.53) là lệch làm tròn, không có chunk editor trong `dist/index.html`.

## Tồn đọng, không chặn quyết định commit

- SEC-01: rules vẫn cho đọc học sinh đang active mà không đăng nhập. Không sửa trong bản UI này.
- PERF-03: lọc `active` trên query `classId in` cần index mới. Chưa làm.
- Vị trí cuộn danh sách chưa được nhớ thêm.
- Contrast chưa đo bằng máy.
- File `ShowdownStudentView-*.js` vẫn được build (491.60 / 163.13 kB) nhưng không file nào của trang đầu trỏ tới nó khi flag Showdown tắt.
- `npm run test:rules` không mở được cổng 8085 vì PID 4 đang giữ. Cùng bộ test chạy cổng tạm 8095: 56/56. `firebase.json` không đổi.
- Lighthouse và số lần đọc Firestore production: NOT RUN.
- Chưa thử trên dữ liệu lớp thật: chọn tên, mở bài, nộp báo cáo, nộp file, đổi buổi, sửa lớp. Những việc đó có thể ghi tiến độ.

## Rollback

Sau khi bạn cho commit, rollback bằng revert đúng các commit của nhánh này. Không reset dữ liệu, không deploy rules, không xóa lớp hay học sinh.
