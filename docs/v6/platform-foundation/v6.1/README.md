# hungtranPM — V6.1 Agent Starter

Ngày 12/12/2026. Scope đã duyệt: Architecture & Code Quality. Chỉ tài liệu, không có source patch, không migration hoặc thay đổi production.

## Cách sử dụng
1. Giải nén ZIP vào thư mục gốc `hungtran-pm/`. Tài liệu nằm ở `docs/v6/platform-foundation/v6.1/` để không ghi đè docs/v6 cũ.
2. Gửi Agent nội dung `V6.1_MASTER_PROMPT.md` và yêu cầu đọc đủ các tài liệu còn lại.
3. Agent xác minh HEAD, baseline và bắt đầu refactor an toàn theo workstreams. Một checkpoint cuối, không cần xin duyệt từng task.
4. Khi có Handoff và evidence, review lại source rồi mới accept. Không chuyển V6.2 trước duyệt.

## File map
- SOURCE_AUDIT: nguồn và hiện trạng, baseline reference, rủi ro tồn đọng.
- ARCHITECTURE_SPEC: boundaries, contracts, scope, non-goals.
- REFACTOR_PLAN: W0–W6, file targets, thứ tự triển khai.
- ACCEPTANCE_MATRIX: test scenarios, expected behavior, evidence.
- MASTER_PROMPT: instruction đầy đủ cho Coding Agent.
- HANDOFF: template trạng thái và chuyển giao, phải cập nhật bằng kết quả thật.

Không có HTML mockup vì V6.1 chỉ refactor nội bộ. Các tên module mới là gợi ý; Agent phải thích nghi với checkout hiện tại. Baseline review tĩnh và GitHub CI success không thay thế test local/runtime. Không dùng các tài liệu này làm căn cứ tự ý đổi schema hoặc deploy.
