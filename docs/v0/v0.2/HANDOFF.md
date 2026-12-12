# V0.2 handoff

**Trạng thái:** `V0_2_BLOCKED`

Lý do: spec yêu cầu kiểm thử trình duyệt cho luồng vào lớp, reload, admin và upload trước khi `READY`. Phiên này không có project demo tách khỏi Firebase production, nên UX01, UX03 và ADM01 là NOT RUN. Không nâng thành PASS.

Không merge `main`. Không deploy. Không bắt đầu V0.3. Không Up Level.

## Mốc

- Baseline development: `7695b036a1455a9f0cd887ea88f64340aed08236`
- Main: `cc4dde30e594da64ccdefc4740aa7795e7df759c`
- Candidate: `a1649efec2663f32b5e6afe87126007f39af539f` trên `cursor/v0-2-student-portal-security`
- CI remote: không chạy. Local: unit 397, rules 56 trên cổng 8095, migration 40, lint 0 lỗi / 727 cảnh báo, build và audit gate exit 0

## Học sinh thấy gì

Vẫn nhập mã hoặc mở link, chọn tên, vào học. Không có bước đăng nhập. Form báo cáo không còn được điền link từ server. Ô trống không xóa link đã lưu. Lịch sử báo cáo và tên file các lần trước trên server không còn hiện. Biên lai nằm trên máy. Giáo viên vẫn duyệt đề xuất và xem báo cáo trong admin.

## Rủi ro

Bạn cùng lớp biết tên vẫn có thể gửi báo cáo hoặc file dưới tên đó. Spy và rules Showdown chưa xử lý.
