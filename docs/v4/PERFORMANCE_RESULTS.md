# Performance results

Chỉ có baseline V4.0. Chưa có số sau khi sửa.

## Đã đo

Baseline V4.0, `npm run build:analyze`: initial JS preload **1523.38 kB raw, 484.18 kB gzip**. Trong đó chunk editor **474.77 / 158.36 kB** bị tải cùng trang đầu.

V4.5, cùng lệnh `npm run build:analyze`, 07/12/2026 sau lần rà giao diện: `dist/index.html` vẫn không preload editor. Initial JS preload **1071.28 kB raw, 332.53 kB gzip**. Lệch 0.07 kB raw so với số V4.3, gzip giữ **332.53**. CSS **183.26 / 28.01 kB**. `npm run build` production cũng không có chunk editor trong preload.

CodeMirror còn trong file `ShowdownStudentView-*.js` (491.60 / 163.13 kB). Không có file JS nào trỏ tới file đó khi flag Showdown tắt, nên trình duyệt không tải. Flag không được bật.

V4.5.1, cùng lệnh `npm run build:analyze`, 08/12/2026: 16 file JS trong `dist/index.html` cộng lại **1072.81 kB raw**. Tổng cột gzip của Vite cho đúng các file đó là **332.95 kB**. So với 332.53 kB của V4.5 là **+0.42 kB**. CSS giữ **183.26 / 28.01 kB**. `ShowdownStudentView-*.js` vẫn không được `index.html` tham chiếu. Raw đo bằng tổng byte chia 1000, cùng cách làm tròn với các số V4.5.

## Chưa đo

| Mục | Lý do |
|---|---|
| Lighthouse 3 lần | Không có Lighthouse trong lockfile. Không cài thêm. |
| LCP, CLS, INP | Không có lab trace và không có field data. |
| Số read Firestore cold/warm | Không dùng production. Emulator không có bộ dữ liệu lớp đại diện. |
| Billing của listener roster V4.5.1 | Không có fixture lớp trên emulator. Không công bố số document đọc. |

## Hình dạng request, chưa đếm document

Phân tích code, không phải số đo:

- Vào trang học sinh: 1 listener document lớp và 1 listener học sinh active của lớp. Đổi buổi không đọc lại roster.
- V4.5.1: test component đếm `subscribeActiveStudentsByClass`. Đổi buổi, vào game và thoát game không gọi thêm listener. Đổi lớp thì hủy listener cũ. Đây là số lần subscribe trong test, không phải số document Firestore.
- Trang Báo cáo, bài nộp và phản hồi gọi `loadAdminClasses`, giờ chỉ đọc danh sách lớp.
- Tổng quan vẫn đọc lớp, học sinh, rồi bài nộp theo buổi. Khóa cache có số buổi. Mở buổi mới xóa cache.
- Chưa có số document đọc trước/sau trên production. Không công bố đạt mục tiêu giảm 30%.

Mục tiêu giảm 30% chỉ áp dụng sau khi có số read trước/sau của đúng luồng. Baseline này chưa đủ để công bố đạt hay không đạt.
