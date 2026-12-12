# Hiệu năng trước và sau

Không sửa source ở V6.3 nên bản build phải trùng V6.2. Build lại ngày 12/12/2026 xác nhận điều đó.

Cách đo: cộng cột gzip của Vite cho mọi file JS được `dist/index.html` tham chiếu bằng script hoặc modulepreload. Không cộng hai lần. Không tính CSS vào tổng JS. Không dùng gzip của zlib tự tính.

| | V6.1 `6a7036d` | V6.2 và V6.3 `9fecf58` |
|---|---|---|
| Số file JS preload | 16 | 16 |
| Chunk index gzip | 49.93 kB | 50.09 kB |
| Tổng JS preload | 334.13 kB | 334.29 kB |
| CSS gzip | 28.01 kB | 28.01 kB |

Tăng từ V6.1 sang V6.2 là 0.16 kB, dưới 5%. Từ V6.2 sang V6.3 là 0 kB.

`ShowdownStudentView` gzip 163.13 kB vẫn là chunk riêng, không có trong `index.html`. Lessons gzip 10.15 kB và editor không nằm trong preload.

Query và listener: không đo lại billed reads. Số lần gọi mock của Thống kê, dashboard và Spy giữ như `docs/v6/platform-foundation/v6.2/BASELINE_AND_PERFORMANCE.md` vì code không đổi và test liên quan vẫn pass.

Lighthouse, LCP, CLS, INP: NOT RUN.
