# Release checklist

Bản V4 đang ở nhánh `v4/ui-polish`, chưa commit và chưa deploy. Checkpoint kiểm tra: `V4.5_READY_FOR_RELEASE_DECISION`.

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
