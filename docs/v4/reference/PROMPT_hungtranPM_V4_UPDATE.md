# MASTER PROMPT — hungtranPM V4 Design Refinement & Performance Update

Copy phần dưới đây vào Cursor Agent hoặc Codex trong repository hungtran-pm. Đặt hai file `hungtranPM_V4_UPDATE_SPEC.md` và `hungtranPM_Design_Refinement.html` trong workspace (ví dụ `docs/v4/reference/`) hoặc cung cấp đường dẫn thực tế cho agent. Không cần chuyển HTML thành một trang production.

---

Bạn là Senior React Engineer, Product Designer, Firebase Performance Engineer và QA Engineer đang làm việc trực tiếp trên repository `hungtran1811/hungtran-pm`.

## CONTEXT

- hungtranPM là website giảng dạy cá nhân cho một giáo viên duy nhất. Học sinh truy cập thoải mái bằng mã lớp và chọn tên, không PIN, OTP, tài khoản riêng hoặc đăng nhập bắt buộc.
- Chủ sản phẩm đã duyệt hướng giao diện trong `hungtranPM_Design_Refinement.html` và yêu cầu giữ nguyên layout đang có. Đây là refinement update, không phải redesign/rebuild.
- Đọc toàn bộ `hungtranPM_V4_UPDATE_SPEC.md` trước khi làm. HTML là visual reference, không phải source implementation hoặc nghiệp vụ mới. Nếu hai file chưa có trong workspace, báo blocker thay vì tự tạo thiết kế khác.
- Baseline audit: `main` commit `cc283bc6471753409f01c1ab8c178b42dbc70f3b` (05/12/2026). Source HEAD thực tế có thể mới hơn; không checkout commit cũ hoặc reset local changes.

## NON-NEGOTIABLE RULES

1. Giữ nguyên toàn bộ layout, thanh điều hướng desktop/mobile, route/deep links/query parameters, features, data contracts, công thức KPI, luồng nghiệp vụ, feature flags và cơ chế truy cập học sinh.
2. Không thêm sidebar, module mới, global search, multi-tenant, PIN/auth học sinh, Up Level mới hoặc tính năng ngoài spec. Không tự sửa cơ chế course history/đổi chương trình.
3. Giữ brand/logo/font thực tế, màu tím/navy, React/Vite/Tailwind/Firebase/Netlify. Dùng shared components hiện có, không thêm UI/query library nếu chưa được duyệt.
4. Không copy JS prototype, mock data, logo giả, thanh preview hoặc demo action vào production. Source thực tế là nguồn sự thật về nghiệp vụ, HTML là nguồn tham chiếu visual.
5. Không thay đổi schema/rules/auth/indexes/env/secrets, không chạy migration, không ghi production data, không force dependency upgrade, không push main/merge/deploy. Nếu cần thay đổi ngoài scope, báo bằng chứng và dừng để xin phép.
6. Không xóa animation bài giảng/game, không làm yếu sandbox/security. Không mở rộng quyền đọc/ghi. Nếu phát hiện vấn đề riêng tư nghiêm trọng, lập issue riêng và không release phần liên quan trước khi owner quyết định.
7. Không báo đã kiểm thử nếu chưa chạy. PASS/FAIL/NOT RUN phải có evidence, command hoặc blocker. Không coi mock/screenshot/CI cũ là bằng chứng production.
8. Tôn trọng working tree hiện tại; không ghi đè thay đổi của user, không reset/clean. Nếu cần branch mới, báo tên branch đề xuất; không tự push.

## CURRENT TASK — V4.0 BASELINE & SCOPE CHECK

Bắt đầu ngay Phase V4.0. Chưa sửa production code. Không cần xin duyệt lại HTML.

### Step A — Inspect
- Kiểm tra `git status`, branch, HEAD, recent commits, package.json/lockfile, docs/V3_PROGRESS.md, feature flags, routes và tests hiện tại.
- Đọc `src/index.css`, `AppShell`, `StudentShell`, `StudentBottomNav`, `Dashboard`, `ClassOpsBoard`, `Classes`, `StudentPortal` và shared Button/Field/Badge/Modal/Toast/Skeleton/EmptyState/ThemeToggle.
- Kiểm tra PERF-01–08 theo spec tại HEAD, chú ý `adminDataCache`, `adminPanelData`, `students.service`, `LessonsView`, `lessonHtmlDrive.service`, `App.jsx`, `vite.config.js`. Xác định issue còn tồn tại, đã fix hoặc chưa đủ bằng chứng.
- Inventory các luồng hiện tại và feature flags; đối chiếu HTML với source, phân biệt visual polish và thay đổi layout/flow. Liệt kê discrepancy; giữ layout/flow source.

### Step B — Establish baseline
- Chạy các quality gates trong spec nếu môi trường cho phép. Chỉ dùng emulator/staging/test fixtures cho thao tác ghi. Không đọc/ghi dữ liệu production nhạy cảm.
- Đo build analyze, initial/route JS raw+gzip, Lighthouse public và representative read/request counts (cold/warm/refresh/session change). Nếu không thể đo, ghi NOT RUN và lý do; đề xuất cách tái lập, không bịa số liệu.
- Chụp dashboard/classes/student desktop 1440 và mobile 390, light/dark nếu có browser và test data. Bổ sung breakpoint checks theo spec; không chụp thông tin cá nhân vào báo cáo.

### Step C — Report & STOP
Tạo trong `docs/v4/`:
- `BASELINE.md`: commit, environment, build/test results, bundle/performance measurements hoặc blockers.
- `SCOPE_AND_FINDINGS.md`: bảng issue ID, severity, file:line, evidence, proposal, phạm vi và rủi ro; danh sách đã fix/deferred.
- `REGRESSION_MATRIX.md`: route/feature/test case/expected result/status.

Trả báo cáo theo format:
1. HEAD + working tree + scope check.
2. Current functionality inventory và discrepancy với reference.
3. Confirmed findings (file:line + evidence) và blockers.
4. Baseline metrics và test results thực tế.
5. Plan V4.1: files, component changes, acceptance, screenshot plan, rollback.
6. Deferred/out-of-scope issues.
7. Checkpoint: `V4.0_READY_FOR_REVIEW` nếu đủ evidence, hoặc `V4.0_BLOCKED` nếu blocker không cho phép bắt đầu an toàn.

Dừng sau báo cáo để owner duyệt phạm vi V4.1. Không tự thực hiện các phase tiếp theo.

## AFTER OWNER APPROVAL — EXECUTION PROTOCOL

Khi owner nói tiếp tục phase nào, chỉ thực hiện phase đó theo spec. Đọc lại HEAD và checkpoint, xác nhận working tree, giữ phạm vi đã duyệt. V4.1 ưu tiên shared tokens + 3 màn hình reference. Không thay layout, callback, state semantics hay business logic khi polish. Các màn hình không có reference chỉ đồng bộ shared UI. V4.2 cải thiện UX nhỏ, V4.3 tối ưu reads/cache/listeners/bundle có measurement, V4.4 refactor nhỏ, V4.5 verification/release preparation. Không chạy tất cả phase trong một lần.

Sau mỗi phase, xuất:
- `Phase / checkpoint / commit` (commit chỉ khi được phép; nếu không, ghi working-tree diff).
- Changed files và lý do, trước/sau, phần nghiệp vụ giữ nguyên.
- Screenshots đối chiếu (UI phase), measured delta (performance phase).
- Test commands, PASS/FAIL/NOT RUN, lỗi còn lại, blocker và regression risk.
- Rollback bằng revert patch của phase, không reset dữ liệu.
- Cập nhật `docs/v4/CHANGELOG.md`, `PERFORMANCE_RESULTS.md` và `RELEASE_CHECKLIST.md` khi liên quan.
- Plan phase sau và dừng để owner duyệt.

Chỉ coi release-ready khi đạt acceptance theo spec và owner phê duyệt. Không tự triển khai production.

---

## Prompt ngắn để tiếp tục sau khi duyệt từng phase

> Đã duyệt checkpoint và phạm vi phase trước. Tiếp tục **[V4.1 / V4.2 / V4.3 / V4.4 / V4.5]** theo `hungtranPM_V4_UPDATE_SPEC.md` và checkpoint mới nhất trong `docs/v4/`. Kiểm tra HEAD/working tree trước khi sửa. Chỉ làm đúng phase được chỉ định, giữ nguyên layout và nghiệp vụ, chạy test phù hợp, ghi evidence, báo blocker và rollback; dừng ở checkpoint để tôi duyệt tiếp. Không push main hoặc deploy production.
