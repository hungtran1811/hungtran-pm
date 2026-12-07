# hungtranPM V4 — Design Refinement & Performance Update

**Phiên bản:** 1.0 · 07/12/2026  
**Trạng thái:** Visual reference đã được chủ sản phẩm duyệt; implementation chưa thực hiện.  
**Repository:** https://github.com/hungtran1811/hungtran-pm  
**Baseline audit:** `main` / `cc283bc6471753409f01c1ab8c178b42dbc70f3b` (05/12/2026). Kiểm tra HEAD thực tế trước khi sửa.  
**Website:** https://hungtranpm.com  
**Reference:** `hungtranPM_Design_Refinement.html`  
**SHA-256 reference:** `d201bd2cbb5e1115a0a8fe36da3c70d76ad96ca81e2e1b139ae96794a64d5576`  
**Prompt thực thi:** `PROMPT_hungtranPM_V4_UPDATE.md`

## 1. Product direction và phạm vi

hungtranPM là Personal Teaching Workspace dành cho **một giáo viên duy nhất**, không phải SaaS/LMS thương mại. Học sinh truy cập bằng mã lớp và chọn tên, không đăng ký tài khoản, không PIN, OTP hoặc mật khẩu. Ưu tiên thao tác nhanh trong lớp học, giao diện dễ hiểu và chi phí vận hành thấp.

**Refinement, không redesign, không rebuild.** Giữ layout, điều hướng, luồng nghiệp vụ, data contracts, route và tính năng hiện có. Cải thiện presentation, usability, performance và code quality ở mức cần thiết. Không mở rộng phạm vi sang feature mới.

### 1.1 Must preserve (bắt buộc)

- React 19, Vite 8, Tailwind 4, React Router 7, Firebase/Firestore, Netlify Functions, Drive/Cloudinary; xác minh version thực tế, không nâng major dependencies theo ý agent.
- Admin: header sticky, nav ngang desktop, bottom nav mobile; tài khoản/cài đặt/thống kê theo vị trí hiện tại; Dashboard KPI, bảng tình hình lớp, khung đổi buổi; Classes card grid và tabs; Students, Lessons, Reports, Analytics, Settings, Mini Games và mọi feature flag.
- Student: nhập mã lớp/chọn tên; giữ header, ba mục Trang chủ/Bài học/Dự án, bottom nav mobile, hero, KPI, hành trình học tập, dự án, khóa đã học, mini-game notice, chế độ xem bài hiện tại và xem lại.
- Giữ route và deep link kể cả query params, redirect, đường dẫn bài giảng, dự án, trình chiếu, bài nộp; giữ điều kiện hiển thị theo feature flags và phase.
- Giữ chức năng `Thêm khóa đã học`, cách đổi chương trình hiện tại, lịch sử và cách lưu báo cáo/bài nộp đang tồn tại. **Không tự động kích hoạt `switchClassCourse()` hoặc đưa lại cơ chế Up Level/PIN đã gỡ.** Khác biệt nghiệp vụ phải ghi riêng, không tự sửa trong V4.
- Giữ khả năng render HTML/Markdown, iframe/sandbox, xử lý tài nguyên Drive, CSS/SVG, focus mode, nộp bài, phản hồi, các mini game, phiên chơi realtime và trình chiếu.
- Giữ công thức KPI, trạng thái lớp/học sinh, tỷ lệ báo cáo/file, thuật toán game, các validation và quyền hiện hữu. Không thay mock data cho dữ liệu thật.

### 1.2 Out of scope

Không sidebar mới, không global command palette, không dashboard/module mới, không Student 360 mới, không AI, không multi-tenant, không tài khoản học sinh, không PIN/OTP, không đổi data schema, không migration dữ liệu, không thay đổi rules/auth/env/secrets/function contracts ngoài phạm vi được duyệt riêng. Không cài UI framework hoặc query library mới chỉ để polish. Không đổi theme/brand/logo. Không chuyển folder toàn repository, không rewrite page hàng loạt. Không deploy production, merge/push main hoặc chạy lệnh phá hủy dữ liệu.

### 1.3 Thứ tự ưu tiên nguồn sự thật

1. Ràng buộc chủ sản phẩm trong tài liệu này.
2. Source code HEAD và test hiện có đối với nghiệp vụ.
3. HTML đã duyệt đối với visual hierarchy, colors, component styling.
4. Quyết định kỹ thuật nhỏ của agent nếu cần, có ghi lý do.

HTML là prototype độc lập, có mock data, logo minh họa, thanh chuyển màn hình và JS demo. **Không copy nguyên HTML, JS, demo labels, mock IDs hoặc nội dung giả vào React production.** Giữ `BrandLogo`, icon Lucide và các component thực tế. Nếu reference khác source về layout/chức năng, giữ source. Ví dụ ô tìm kiếm luôn hiển thị, vị trí nút theme hoặc nút chi tiết riêng trong prototype không tự động trở thành yêu cầu đổi UI structure; giữ điều kiện/vị trí hiện tại, đề xuất riêng nếu cần.

## 2. Design system — Refined Violet

Dùng tokens hiện có trong `src/index.css`; map có chọn lọc các token reference dưới đây. Không ghi đè global CSS hàng loạt, không làm ảnh hưởng style bên trong bài giảng hoặc màn trình chiếu game.

| Token | Light | Dark (reference) | Usage |
|---|---|---|---|
| canvas | #F5F6FB | #101322 | Background |
| surface | #FFFFFF | #181D30 | Card, modal |
| soft | #F8F8FC | #20263B | Subtle surface |
| ink | #181C34 | #F2F3FB | Main text |
| muted | #626B85 | #A7B0CA | Secondary text |
| line | #E5E7F1 | #30364E | Border |
| brand | #6157E8 | #8D83FA | Accent |
| brand-text | #4F46D6 | #C4BEFF | Links/active states |
| brand-soft | #F1EFFF | #2C2850 | Selected surface |
| navy | #1B2143 | #1B2143 | Brand |
| good | #187752 / #E8F6EE | #91DFB5 / #19382C | Success |
| warn | #93600C / #FFF4DA | #F4D08A / #3C3022 | Attention |
| bad | #B22E44 / #FCEBEF | #FFABB9 / #462936 | Error/support |

- Typography: giữ `Segoe UI Variable`, `Segoe UI`, Inter, system-ui; body khoảng 14px, secondary 12–13px, page title 23–29px tùy viewport, heading 16–18px. Số KPI tabular nums, không lạm dụng bold/uppercase. Không tải webfont mới.
- Spacing: dùng nhịp 4/8/12/16/20/24; card padding phù hợp mật độ hiện tại, radius khoảng 12–16px; button 9–12px; shadow nhẹ, dark không shadow dư thừa. Các kích thước là reference, giữ breakpoint/layout hiện tại.
- Button: primary cho hành động chính; secondary/soft cho mở xem; ghost cho phụ; destructive có nhãn rõ. Không đổi callback, disabled/loading semantics.
- Forms: label rõ, focus-visible, validation cạnh field, trạng thái disabled dễ nhận biết; không đổi điều kiện validation. Touch target ưu tiên 44px, icon-only có accessible name.
- Table: header rõ, số liệu canh nhất quán, status chip có text, màu không phải tín hiệu duy nhất; giữ cột, thứ tự, liên kết, sticky header và mobile fallback đang có. Không thêm chart thay cho table.
- Card/status: dùng semantic color ở điểm cần chú ý, không biến cả màn hình thành nhiều khối gradient. Giữ thông tin cũ kể cả field có feature flag.
- Modal/Toast/Skeleton: reuse component hiện có; giữ focus/escape/confirm/scroll lock, không mất dữ liệu form khi lỗi; tránh layout shift; phân biệt error/empty/loading/permission denied.
- Motion: khoảng 120–180ms cho tương tác thông thường; hỗ trợ prefers-reduced-motion; giữ animation cần thiết cho bài học/game, không dùng CSS global làm tắt chúng.
- Accessibility: WCAG AA mục tiêu cho text thông thường (4.5:1), text lớn (3:1), focus visible, keyboard và aria; kiểm tra contrast thực tế, không mặc định mọi cặp màu đã pass.

## 3. Work packages và phạm vi UX/UI

| ID | Module/file tham chiếu (HEAD có thể đổi) | Yêu cầu | Acceptance |
|---|---|---|---|
| UI-01 | `src/index.css`, `src/ui/components/{Button,Field,Badge,Modal,Toast,Skeleton,EmptyState,ThemeToggle}.jsx` | Token/component polish có phạm vi | Các variant/props/callback cũ vẫn hoạt động; không ảnh hưởng nội dung bài giảng |
| UI-02 | `src/ui/components/AppShell.jsx`, `src/pages/student/StudentShell.jsx`, `StudentBottomNav.jsx` | Nav states, text, icon, spacing, touch targets | Giữ thứ tự/nav items, breakpoint 701px hiện hữu, header/bottom nav, account menu, safe area |
| UI-03 | `src/pages/admin/Dashboard.jsx`, `src/ui/components/ClassOpsBoard.jsx` | KPI/row/status/quick-set styling; chỉ làm rõ hành động có sẵn | Bốn KPI theo feature flag, bảng/cột, sticky quick-set; KPI đúng giá trị; đổi buổi/giai đoạn và mở lớp vẫn chạy |
| UI-04 | `src/pages/admin/Classes.jsx`, `ClassFilterBar.jsx` nếu có sử dụng | Card, tab, filter, modal polish | Grid hiện tại, đầy đủ trường, tabs, tìm kiếm theo điều kiện hiện có, chi tiết, thêm khóa đã học, hoàn thành/khôi phục và CRUD không đổi |
| UI-05 | `src/pages/student/StudentPortal.jsx`, `src/pages/Home.jsx` | Hero, primary CTA, 3 KPI, journey, project, course history, form nhập mã lớp/chọn tên | Giữ route, phase/feature flags; học sinh không thêm thao tác; game notices vẫn hiển thị |
| UI-06 | `src/pages/admin/{Students,Lessons,Reports,ReportsHub,Feedback,AnalyticsPage,Settings,Submissions}.jsx` | Dùng shared tokens/component đã duyệt để đồng bộ các page chưa có prototype riêng | Không đổi bố cục, không bỏ action, không đổi nghiệp vụ hoặc công thức thống kê |
| UI-07 | `src/pages/student/{LessonsView,FinalProjectStudentView,ProgressReportView,DriveSubmitPage,StudentSubmitHubPage}.jsx`, `LessonContent.jsx` | Polish phần UI bao quanh nội dung, CTA/form/status | HTML/Markdown, CSS/SVG, focus mode, resource links, submit và history vẫn hoạt động |
| UI-08 | `src/pages/admin/MiniGames.jsx`, game pages và student game views | Chỉ đồng bộ component chung/controls; giữ game identity và presentation | Lobby/gameplay/timing/score/reconnect/audio/keyboard không đổi |

Các module UI-06–08 không có mockup chi tiết đã duyệt: chỉ áp dụng shared visual system, không tự thiết kế lại. Nếu cần thay cấu trúc màn hình, dừng và trình phương án riêng.

### UX micro-improvements (không thay nghiệp vụ)

| ID | Yêu cầu | Giới hạn/acceptance |
|---|---|---|
| UX-01 | Giữ filter, selection, vị trí scroll khi refresh hoặc quay về danh sách ở cùng scope | Không mang state sai lớp/buổi/tài khoản; không ghi dữ liệu riêng tư vào storage; không đổi URL contract |
| UX-02 | Loading tại nút, chống double-submit, giữ nội dung cũ khi background refresh | Không cho thao tác trên dữ liệu cũ nếu làm sai scope; xử lý retry/failure rõ ràng |
| UX-03 | Giữ modal và draft khi lưu thất bại; chỉ đóng sau success | Giữ confirmation destructive và validation sẵn có |
| UX-04 | Text error/empty state cụ thể, không nhầm lỗi mạng với dữ liệu rỗng | Không lộ secrets/stack trace; không giả định dữ liệu được lưu |
| UX-05 | Duy trì lựa chọn lớp/buổi trong luồng hiện tại khi phù hợp | Không thêm tính năng tìm kiếm toàn cục hoặc điều hướng mới |

Nếu một mục UX yêu cầu thay đổi bố cục/flow, đưa vào deferred list; không tự thực hiện.

## 4. Performance backlog — findings từ commit audit

Mọi kết luận phải đối chiếu HEAD; các số dòng dưới đây là mốc tham chiếu, không mặc định lỗi vẫn tồn tại. Ưu tiên thay đổi nhỏ, có test, không thêm infrastructure.

| ID | Evidence / risk | Giải pháp | Test/acceptance |
|---|---|---|---|
| PERF-01 | `adminDataCache.js:13–25` cache chung TTL 90s, không key theo `activeStudentsOnly` | Key theo scope/filter/admin identity nếu thích hợp; dedupe in-flight, clear on logout; không cache nhầm variant | activeOnly true/false trả đúng; concurrent request cùng key dùng chung; lỗi không poison cache; logout/invalidation không rò dữ liệu |
| PERF-02 | `adminPanelData.js:25–28` loadAdminClasses gọi cả fetchAdminBaseData | Tách class-only fetch, reuse class cache | Class-only flow không đọc students; consumers vẫn trả contract cũ |
| PERF-03 | `students.service.js:53–71` lọc active ở client sau khi đọc query classId in | Đẩy filter xuống query **nếu** tương đương semantics và index sẵn có; nếu legacy active thiếu field, giữ tương thích, defer khi cần index/migration | Kết quả đối chiếu fixture legacy, inactive, active; đo reads trước/sau; không sửa production index tự ý |
| PERF-04 | `StudentPortal.jsx:96–162` roster fetch trong class snapshot callback | Tách roster lifecycle theo class identity, trạng thái/visibility, refresh roster có kiểm soát khi thành viên thay đổi; chống stale response khi đổi lớp | Đổi session không trigger roster read không cần thiết; đổi lớp/thêm/bớt HS/ẩn lớp/đổi tên vẫn đúng; cleanup listener |
| PERF-05 | `LessonsView.jsx`, `lessonHtmlDrive.service.js`, `LessonContent.jsx` | Audit metadata/content fetch, cache key theo lesson/revision/scope nếu thích hợp; lazy load editor/content; tránh sanitize/render lặp; không sửa sandbox policy | Bài hiện tại, bài cũ, HTML/CSS/SVG, file resource, lỗi tải, focus mode; không hiển thị lesson stale hoặc khóa chưa mở |
| PERF-06 | `adminPanelData.js:43–60,73–132` feedback fan-out và cache dashboard key chỉ chứa class code | Cache key đúng scope/buổi; targeted invalidation; hạn chế fan-out theo nhu cầu, giữ partial failure semantics | Đổi buổi invalidate đúng; không dùng file ratio buổi cũ; giữ KPI và feedback average đúng; không giới hạn làm mất dữ liệu |
| PERF-07 | `App.jsx`, `vite.config.js:138–172` đã lazy load/manual chunks; có build:analyze | Đo initial/route chunks (raw/gzip), xem editor/games có tải sớm không; chỉ tối ưu nếu có bằng chứng | Không tăng đáng kể initial route JS; không lỗi dynamic import, cache deploy hoặc route fallback |
| PERF-08 | `index.css` 34KB source ở baseline; animation hero và CSS shared | Audit duplicate/unused selectors dựa trên usage; scoped CSS; reduced motion | Không xóa class runtime hoặc CSS bài giảng/game; compare screenshots và interaction |

Giới hạn query 200/500 và lịch sử theo time-window/index là rủi ro mở rộng cần ghi nhận, không phải yêu cầu pagination hoặc đổi course schema trong V4. Không cắt bớt dữ liệu làm sai thống kê chỉ để đạt read budget.

### Security/data findings — ghi riêng, không tự thay đổi phạm vi

Audit trước phát hiện `firestore.rules:871–883` có public read học sinh active; `pastCourses` có thể chứa link dự án cũ; chọn tên không xác thực danh tính. Đây là risk về quyền riêng tư, không phải bằng chứng rò rỉ thực tế. App Check không thay thế xác thực. Kiểm tra lại HEAD, lập issue riêng nếu còn tồn tại. Không tự triển khai PIN/auth/migration/rules changes. Nếu phát hiện rủi ro nghiêm trọng trong phần đang sửa, dừng phần đó và xin quyết định trước khi release. Không mở rộng quyền đọc, ghi hoặc public exposure trong bất kỳ patch nào.

## 5. Delivery phases

### V4.0 — Baseline & scope check
- Kiểm tra git status, branch, HEAD, package scripts, flags, route inventory, relevant tests, docs/V3_PROGRESS.md, HTML checksum. Không ghi đè thay đổi local.
- Chạy baseline gates nếu môi trường cho phép; đo build analyze, Lighthouse, representative Firestore reads bằng staging/emulator/test fixtures. Ghi rõ công cụ, dữ liệu, viewport, network/device profile, cache state.
- Chụp UI trước cập nhật (dashboard, classes, student; light/dark, desktop/mobile); không dùng dữ liệu cá nhân trong screenshot chia sẻ.
- Xuất scope table, discrepancy, list file dự kiến, risks, acceptance và rollback. **Dừng để duyệt phạm vi triển khai V4.1; HTML đã duyệt nên không đề xuất thiết kế lại.**

### V4.1 — UI Polish
UI-01–05 trước; UI-06–08 đồng bộ nhẹ sau khi ba màn hình reference pass. Patch nhỏ, screenshots trước/sau. Không triển khai UX/performance song song trong cùng diff nếu không cần thiết.

### V4.2 — Usability
UX-01–05 theo thứ tự luồng hay dùng. Chỉ áp dụng nếu không đổi layout/navigation/data contracts. Unit/component tests cho state và error handling.

### V4.3 — Performance
PERF-01–08, ưu tiên 01,02,04,06. Mỗi thay đổi có baseline và test tương đương kết quả. PERF-03 nếu cần index mới thì báo riêng. Không bắt buộc dùng TanStack Query.

### V4.4 — Code quality
Chỉ tách logic trùng lặp hoặc hooks có bằng chứng cần thiết trong file đã sửa. Giữ public exports/import conventions, không di chuyển toàn bộ folder. Không refactor để chạy theo line count.

### V4.5 — Verification & release preparation
Toàn bộ gate + smoke test trên preview/staging. So sánh baseline và screenshot. Lập release notes, rollback và danh sách tồn đọng. Không tự deploy/merge.

Sau mỗi phase: báo cáo files, diff summary, evidence, checks PASS/FAIL/NOT RUN, screenshot, known issues, next phase; chờ owner duyệt phase kế tiếp. Có thể gộp sửa nhỏ cùng phase nhưng không mở rộng scope. Không dùng kết quả CI cũ làm test result mới.

## 6. Test matrix & nghiệm thu

### 6.1 Quality gates (theo package.json HEAD)
```bash
npm ci
npm run lint
npm test
npm run test:migration
npm run test:rules
npm run build
npm run audit:security:gate
npm run build:analyze
```
`npm run ci` có thể thay thế nhóm lint/test/migration/rules/build/audit nếu script vẫn tương đương. Node >=22.12 <25 theo baseline, CI Node 22 + Java 21. Không tự cài deps ngoài lockfile, không chạy `npm audit fix --force`. Test rules trên emulator; tuyệt đối không chạy migration/deploy production. Chỉ test với tài khoản/dữ liệu test được phép. Nếu thiếu env/Java/browser, báo blocker và NOT RUN, không tự tạo secret.

### 6.2 Regression smoke
- Admin login/logout, account menu, theme; dashboard KPI/ratios, refresh, lỗi Drive, quick-set session/phase, mở lớp; class filters/tabs/CRUD/detail/Thêm khóa đã học; student search/profile; curriculum edit/upload/preview; report filters/copy/Drive links; Analytics; Settings; feature flags on/off.
- Student nhập mã hợp lệ/sai/alias, chọn tên/ghi nhớ/đổi tên đã chọn/đổi lớp; active/completed/archived/hidden states theo hiện trạng; mở buổi hiện tại, xem lại bài/khóa cũ, khóa bài chưa mở, project phase, report submit/history, file submit, game join và presentation.
- Network slow/error, empty dataset, long class names, Vietnamese diacritics, loading, modal failure, duplicate click, mobile keyboard/safe area, refresh/back navigation.
- Không tạo/xóa lớp production, không thay đổi tiến độ học sinh thật trong test.

### 6.3 Visual acceptance
Desktop 1440px, 1024px; mobile 390px, 320px; thêm breakpoint 700/701px và tablet nếu có. Light/dark, focus/keyboard, reduced motion. Không tràn viewport, không che CTA, không mất trường/action; bảng mobile theo fallback cũ. So sánh ảnh trước/sau với reference, chỉ đánh giá styling và usability, không sao chép mock. Các route không có reference giữ layout.

### 6.4 Performance acceptance
| Metric | Target / cách đo |
|---|---|
| Firestore reads | Mục tiêu giảm 30% ở các luồng cache/roster đã đo; không yêu cầu giảm đồng loạt hoặc hy sinh correctness |
| Lighthouse public | Mục tiêu >=90, dùng cùng profile, cold run, median ít nhất 3 lần; không coi là field metric |
| LCP / CLS | Mục tiêu <=2.5s / <=0.1 trên luồng phù hợp; ghi điều kiện đo |
| INP | Mục tiêu field p75 <=200ms nếu có dữ liệu thực; lab interaction proxy ghi riêng, không giả lập thành INP field |
| Bundle | Ghi initial/route raw+gzip before/after; mọi tăng đáng kể giải thích và được duyệt |
| Functional parity | 0 regression chưa xử lý; tất cả gate áp dụng pass hoặc owner chấp nhận blocker có lý do |

Nếu baseline đã đạt tốt, không cần thêm abstraction để đạt con số. Nếu target không đạt, báo measured delta và trade-off, không tự công bố pass.

## 7. Báo cáo, rollback và tài liệu

Tạo `docs/v4/` với `BASELINE.md`, `SCOPE_AND_FINDINGS.md`, `REGRESSION_MATRIX.md`, `CHANGELOG.md`, `PERFORMANCE_RESULTS.md`, `RELEASE_CHECKLIST.md`; có thể bổ sung screenshot manifest. Không commit fixture chứa tên/link cá nhân. Ghi checkpoint commit thực tế, không claim CI mới nếu chỉ đọc CI 05/12. Mỗi phase branch/commit riêng nếu owner cho phép; không reset/clean working tree. Rollback bằng revert patch/commit của phase, giữ schema/data/env nguyên vẹn; xác định rõ deployment rollback chỉ do owner thực hiện. Không dùng git reset --hard.

## 8. Definition of Done

- [ ] Layout, navigation, routes và toàn bộ nghiệp vụ cũ được giữ.
- [ ] Ba màn hình visual reference được đối chiếu và duyệt; các màn khác đồng bộ component, không redesign.
- [ ] Học sinh vẫn truy cập bằng mã lớp + chọn tên, không có bước xác thực mới.
- [ ] Cache/query/listener thay đổi có test chứng minh tương đương, không stale data cross-scope.
- [ ] Responsive/light/dark/a11y và smoke tests được kiểm tra.
- [ ] Performance evidence trước/sau, known issues, test NOT RUN và lý do được ghi rõ.
- [ ] Không migration, secrets changes, production write, push main hoặc deploy trái phạm vi.
- [ ] Owner duyệt trước release.
