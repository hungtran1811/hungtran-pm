# hungtranPM V6.3 — Platform Stabilization & Release
Ngày chuẩn bị: 12/12/2026. Owner yêu cầu tiếp tục V6.3; không phải phê duyệt deploy.

## Sử dụng
Giải nén ZIP vào root repository; chỉ thêm `docs/v6/platform-foundation/v6.3/`, không ghi đè tài liệu V6.0–V6.2. Đọc `V6.3_MASTER_PROMPT.md`, `V6.3_BASELINE_AND_SCOPE.md`, `V6.3_STABILIZATION_SPEC.md`, `V6.3_IMPLEMENTATION_PLAN.md`, `V6.3_ACCEPTANCE_MATRIX.md`, `V6.3_CARRYOVER_REGISTER.csv` và `V6.3_HANDOFF.md`. Đọc instruction repo và handoff thực tế V6.1/V6.2. Candidate local là nguồn sự thật, không phải SHA main cũ.

Đây là bộ tài liệu triển khai, không phải báo cáo test đã chạy. 42 scenario mới và 115 ID carryover (68 V6.1 + 47 V6.2). Dùng bằng chứng chung để đóng các ID tương đương, không chạy lặp máy móc. W0–W5 là nhóm việc nội bộ, chỉ một gate cuối. Chỉ chủ dự án được chấp nhận ngoại lệ và phê duyệt merge/deploy.
