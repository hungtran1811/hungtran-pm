# Release checklist

Checkpoint hotfix: `V4.5.1_READY_FOR_REVIEW`. Owner đã duyệt để commit và push. Chưa deploy. Bản V4.5 đã ở commit `d69fbb2`.

- [x] V4.1, V4.2, V4.3 và lần rà đã nằm trên nhánh
- [x] Layout, nav, route, flag và cách vào lớp giữ nguyên trong các lần sửa
- [x] Cổng kiểm tra chạy lại ngày 07/12/2026: lint, test 353, migration 40, build, audit high. Rules 56/56 trên cổng tạm 8095
- [ ] `npm run test:rules` trên cổng 8085. Cổng đang bị PID 4 giữ
- [x] Smoke chỉ xem: cổng lớp 1440, 1024, 701, 390, 320 sáng và tối; Tổng quan và Lớp học 1440 và 390 sáng và tối. Không tràn ngang
- [ ] Luồng học sinh có ghi tiến độ, trên dữ liệu lớp thật. Cố ý không chạy
- [x] Không đổi rules, auth, schema, env trong các phase này
- [ ] Owner quyết định commit và push
- [ ] Không deploy cho đến khi owner yêu cầu
- [x] SEC-01 để riêng, không vá trong bản này

## V4.5.1

- [x] Roster tách khỏi query string. Reset danh sách chỉ khi đổi lớp
- [x] Cache bỏ kết quả cũ sau invalidate, logout và force refresh
- [x] Loading, empty và error của roster tách nhau
- [x] Tổng quan giữ dữ liệu cũ khi refresh lỗi và có thông báo
- [x] `npm test` 365/365, `npm run test:migration` 40/40, `npm run lint` 0 lỗi
- [x] JS preload 332.95 kB gzip, không có editor trong `dist/index.html`
- [ ] `npm run test:rules` trên cổng 8085. Không chạy lại vì không sửa rules
- [ ] Số read Firestore của listener roster. Không có fixture
- [x] Owner đã duyệt commit và push
- [ ] Không deploy cho đến khi owner yêu cầu
