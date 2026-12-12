# Hiệu năng V0.2

Cách đo: cộng cột gzip Vite của mọi file JS được `dist/index.html` tham chiếu. Không tính CSS. Không dùng số Firestore bị tính phí.

| | Baseline V6.3 | Candidate V0.2 |
|---|---|---|
| Chunk index gzip | 50.09 kB trong bộ 334.29 kB | 46.38 kB |
| Tổng JS preload | 334.29 kB | 332.01 kB |
| CSS gzip | 28.01 kB trước khi gỡ Showdown | 26.08 kB |

Tổng preload giảm khoảng 2.28 kB so với 334.29 kB. Không vượt 5%.

Cổng học sinh gọi `class-context` một lần khi vào mã đúng, rồi `class-roster` một lần. Workspace chỉ khi đã chọn tên. Làm mới 30 giây khi tab hiện. Không có số đo trình duyệt.
