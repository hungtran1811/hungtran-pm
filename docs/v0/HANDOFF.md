# V0.1 handoff

**Trạng thái:** `V0_1_READY_FOR_OWNER_REVIEW`

Không bắt đầu V0.2. Không merge `main`. Không deploy. Không đổi `firestore.rules` hay schema trong candidate này.

## Mốc

- Baseline: `cc4dde30e594da64ccdefc4740aa7795e7df759c` trên `origin/main`
- Candidate: `2075f1ba44e747990f2d3aad74ffc76c4227d7b2` trên nhánh `cursor/v0-1-foundation-review`
- Node v24.14.0. Lockfile đã bỏ ba gói CodeMirror chỉ phục vụ Showdown

## Đã chốt

- Phương án A: không đăng nhập. Lịch sử riêng chỉ admin. Biên lai và resume nằm trên máy đang dùng.
- Spy tắt trên UI bằng `FEATURE_SPY_GAME_ENABLED = false`. Code giữ để bật lại ở phần game.
- Coding Showdown đã xóa khỏi app. Rules và index Showdown trong repo giữ nguyên vì chưa được phép sửa.

## Kiểm thử candidate

- `npm test`: 71 file, 392 test, exit 0
- `npm run test:rules`: 56/56, exit 0
- Baseline trước đó: 398 unit test, lint 0 lỗi / 839 cảnh báo, migration 40/40, audit gate exit 0 với 6 moderate

Chi tiết ID: `TEST_RESULTS.md`. Việc chưa đóng: `ISSUE_REGISTER.md`.

## Chưa làm, chờ duyệt trước V0.2

1. Siết đọc `students` và `reports` sau khi UI dùng DTO. Cần backup hai collection trước.
2. Gỡ rules Showdown nếu muốn server cũng ngừng nhận ghi. App đã không gọi.
3. Spy: khi mở lại game, tách vai bí mật hoặc chấp nhận vai không còn bí mật.
4. Bảng Q2 nếu muốn giữ một field cho học sinh.

Vào lớp vẫn là mã hoặc link, rồi chọn tên. Không Up Level, không Course Run.

## Rollback

Revert commit trên nhánh review. Không có ghi production để hoàn tác. Rules production không đổi trong checkpoint này.

## Tài liệu

- `BASELINE.md`
- `SOURCE_AUDIT.md`
- `THREAT_MODEL.md`
- `DATA_ACCESS_MATRIX.md`
- `DECISION_REGISTER.md`
- `ISSUE_REGISTER.md`
- `IMPLEMENTATION_SPEC.md`
- `TEST_PLAN.md`
- `TEST_RESULTS.md`
- `HANDOFF.md`
