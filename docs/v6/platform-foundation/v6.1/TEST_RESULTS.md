# V6.1 test results

Ngày 12/12/2026. Baseline SHA `515639ae48b41d7d2ef6c40b966a6273728ac298`. Candidate chưa commit.

| Lệnh | Trước | Sau | Exit |
|---|---|---|---|
| npm test | 63 file, 374 test | 64 file, 376 test | 0 |
| npm run lint | 0 lỗi, 837 cảnh báo | 0 lỗi, 839 cảnh báo | 0 |
| npm run test:migration | không chạy ở đầu vòng | 40/40 | 0 |
| npm run test:rules | cổng 8085 bị chiếm | 56/56 trên cổng 8095 | 0 |
| npm run build | PASS, index gzip 49.49 kB | PASS, index gzip 49.93 kB | 0 |
| npm run audit:security:gate | | exit 0, 6 moderate | 0 |

Không đổi `package-lock.json`.

AbortError happy-dom lúc teardown CSS bootstrap là nhiễu cũ, không làm test fail.

## Matrix

- STU-03, STU-04, STU-05, STU-06: PASS, `src/pages/student/StudentPortal.roster.test.js`
- STU-01, STU-02, STU-07, STU-08, STU-09, STU-10, STU-11, STU-12, STU-13, STU-14: NOT RUN trên trình duyệt
- ADM-06, ADM-07: PASS, `src/lib/courseHistory.test.js`
- ADM-08: PARTIAL, helper `reportDeleteGuard.test.js` PASS, chưa bấm UI
- ADM-11: PASS, `src/lib/submissionAdmin.test.js`
- LES-01 đến LES-11: PARTIAL, editor được tách file, controller lưu giữ nguyên, chưa có test component mới
- GAM-01: PARTIAL, flag Showdown vẫn tắt trong source, chưa mở hub trên trình duyệt
- GAM-02 đến GAM-05: PARTIAL, logic điểm danh chuyển nguyên vào hook, chưa có test mới
- GAM-06, GAM-07: NOT RUN
- REG-01, REG-02, REG-03: NOT RUN
- REG-05 đến REG-10: PASS theo bảng lệnh
- REG-11: PASS theo định nghĩa gzip chunk `index` tăng 0.44 kB, không preload editor
- REG-12: NOT RUN số read thật
- REG-14: PASS tài liệu này và HANDOFF
