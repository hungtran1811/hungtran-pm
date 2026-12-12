# Kết quả kiểm thử V0.2

Ngày 12/12/2026. Node v24.14.0. Không dùng dữ liệu lớp thật.

| Lệnh | Kết quả |
|---|---|
| npm test | exit 0, 72 file, 397 test |
| npm run lint | exit 0, 0 lỗi, 727 cảnh báo. Baseline V0.1 là 839 cảnh báo trước khi xóa Showdown |
| npm run test:migration | exit 0, 40/40, dry-run |
| npm run test:rules | Cổng 8085 bị chiếm, exit 1, emulator không start. Chạy lại bằng config tạm cổng 8095, không sửa `firebase.json`: 2 file, 56 test, exit 0 |
| npm run build | exit 0, 346 module. `index` gzip 46.38 kB. CSS gzip 26.08 kB |
| npm run audit:security:gate | exit 0, 6 moderate |
| Trình duyệt | NOT RUN |

Tổng gzip các file JS trong `dist/index.html`, cột gzip của Vite: 332.01 kB. Baseline V6.3 đã đo 334.29 kB bằng cách đó. Bộ file preload không còn giống hệt vì Showdown và CodeMirror đã ra khỏi app từ V0.1.

Rules pass nghĩa là khách bị từ chối đọc `students`, `classes`, `reports`, và admin vẫn đọc được học sinh và lớp. Không có nghĩa đã duyệt production.
