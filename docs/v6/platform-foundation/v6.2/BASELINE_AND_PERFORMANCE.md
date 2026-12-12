# V6.2 baseline và đo lường

Môi trường: Windows, Node v24.14.0, cùng `package-lock.json` SHA256 `943BC43DA781245E7B4FC13C4FF3868CBC2D24620897B2608FEF92F8795DFD75`. Không dùng credential production. Không ghi lớp thật.

## Baseline V6.1

SHA `6a7036d110a5b903868e2f40fddfa668cf6e65b3`.

- `npm test`: 64 file, 376 test, exit 0. AbortError happy-dom lúc teardown CSS là nhiễu cũ.
- Build Vite 8.1.0, 408 module. CSS `index-Cb4LhiY5.css` 183.26 kB / gzip 28.01 kB.
- Initial JS: 16 file trong `dist/index.html`. Tổng gzip cột Vite **334.13 kB**. Chunk `index` 162.16 kB / gzip 49.93 kB.
- `ShowdownStudentView` có trong `dist/assets` nhưng không có trong `index.html`.

## Sau V6.2

- `npm test`: 72 file, 398 test, exit 0. Cùng nhiễu AbortError, không fail.
- `npm run lint`: exit 0, 0 lỗi, 839 cảnh báo. Bằng baseline V6.1.
- `npm run test:migration`: 40/40, dry-run, không write.
- `npm run test:rules`: 2 file, 56 test, exit 0, emulator cổng 8085.
- `npm run audit:security:gate`: exit 0, 6 moderate (glob, minimatch, uuid). Không `npm audit fix`.
- Build: 409 module. CSS gzip vẫn 28.01 kB.
- Initial JS: cùng 16 file preload. Chunk `index` 162.69 kB / gzip 50.09 kB. Các chunk vendor, Firebase, purify, students, classes, Button, Toast không đổi hash. Tổng gzip **334.29 kB**, tăng 0.16 kB so với 334.13 kB.

## Route chunk gzip

| Chunk | Trước | Sau | Ghi chú |
|---|---|---|---|
| AnalyticsPage | 5.09 | 5.00 | Bỏ query thừa, chunk nhỏ hơn |
| Dashboard | 4.58 | 4.58 | Không đổi |
| MiniGames | 4.47 | 4.47 | Không đổi |
| ReportsHub | 9.95 | 9.99 | Thêm generation |
| useSpySession | 5.27 | 5.35 | Ổn định listener |
| Settings | 3.52 | 3.85 | Helper backup |
| Lessons | 10.16 | 10.15 | Không đổi editor |
| ShowdownStudentView | 163.14 | 163.13 | Vẫn lazy, không preload |

## Query giả lập

Không đo billed reads.

Trang Thống kê, cờ phản hồi buổi học đang tắt:

- Trước: `fetchAdminBaseData` cộng thêm `listStudentsByClassCodes` và `listReportsByClass` tối đa 100 bản mỗi lớp.
- Sau: chỉ `fetchAdminBaseData`. Test `analyticsData.test.js` xác nhận `includeReports: false` không gọi `listReportsByClass`. Học sinh lấy bằng `studentsInClassCodes` từ danh sách đã tải.

Dashboard:

- Lần làm mới sau cùng ghi cache. Lần đọc ấm trong TTL không gọi lại `listLatestSubmissionsByClassLesson` (`adminPanelData.test.js`).
- Request cũ về sau có `discarded: true` và không ghi đè cache.

Spy:

- Đổi `speakerIndex`, giữ nguyên `presentStudentIds`: `subscribeSpyParticipantsByIds` vẫn 1 lần.
- Đổi roster: gọi lại đúng 1 lần với id mới.
- Fixture 20 id: một lần gọi helper, không phải 20 lần từ hook. Helper bên trong vẫn một listener mỗi id, đúng contract cũ.

Điểm danh: server trả `presentStudentIds: []` thì không lấy id trong `sessionStorage`. Lớp A trả về sau khi đã sang lớp B thì UI giữ id của B.
