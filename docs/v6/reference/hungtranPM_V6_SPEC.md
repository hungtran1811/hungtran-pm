# hungtranPM V6 — Connected Teaching Workspace

**Phiên bản đặc tả:** 1.0 · 08/12/2026 (Asia/Ho_Chi_Minh)  
**Repository:** `hungtran1811/hungtran-pm` · baseline tham chiếu `6418b51ed6732d6f4e86033b5322c24a8f4a5405`  
**Trạng thái:** đề xuất triển khai, không phải xác nhận đã sửa source.  
**Tài liệu đi kèm:** `V6_ACCEPTANCE_MATRIX.md`, `PROMPT_hungtranPM_V6.md`, `hungtranPM_V6_Incremental_UI.html` (minh họa chưa duyệt); giữ reference V4 đang có trong repo.

## 1. Mục đích và nguyên tắc sản phẩm

hungtranPM phục vụ **một giáo viên duy nhất**. Giá trị chính là giảm thao tác trước/trong/sau buổi dạy, bảo toàn tài liệu và theo dõi học sinh qua nhiều khóa. Học sinh truy cập mã lớp, chọn tên, đọc bài, làm dự án, nộp bài và chơi game theo chức năng hiện có. Không bắt đăng ký, PIN, OTP, email hoặc tài khoản riêng. Không thêm role, tenant, SaaS, LMS thương mại, giáo viên khác, lịch dạy phức tạp, AI API, thư viện đồ họa mới hoặc mini game mới. Không bật lại Showdown, nộp code hoặc knowledge feedback đang tắt. Không tái triển khai Up Level đã loại bỏ. Không thay đổi luật chơi, cơ chế mã lớp/alias, route cũ, thanh điều hướng, layout tổng thể, font, token, theme và logo V4. Giữ React/Vite/Tailwind/Firebase/Netlify/Drive. Không chỉnh nội dung HTML bài giảng, sandbox hoặc CSS/SVG bên trong bài; không nhúng script thực thi vào bài. Tài liệu HTML minh họa chỉ dùng để duyệt các khối bổ sung, không copy mock data/script vào app.

**Thứ tự quyết định:** source HEAD và nghiệp vụ đang chạy > ràng buộc của owner > spec này > prototype. Nếu khác nhau, ghi rõ và bảo toàn hành vi đang hoạt động. Hưng đã đồng ý chuẩn bị V6, chưa duyệt cụ thể migration, rules, UI mới hay production deployment. Agent được triển khai các sửa lỗi nội bộ an toàn theo scope mà không hỏi lại từng chỉnh sửa; dừng đúng điểm có thay đổi hợp đồng dữ liệu/quyền truy cập/UI đáng kể hoặc thao tác production. Có thể tiếp tục các nhóm độc lập không bị blocker. Không hứa đạt chỉ số khi chưa đo.

## 2. Hiện trạng và issue register khởi điểm

Baseline có CI success (run `47885602679`); 371 unit tests theo changelog V5, chưa chạy E2E độc lập. Đọc lại HEAD, docs/v4, docs/v5, flags và test trước khi sửa. V5 đã cải thiện chọn chương trình, phạm vi xóa báo cáo, attendance, request bài nộp, trạng thái Analytics; còn ANL-03/04/05, HIS-01, RPT-04, SUB-03. Các phát hiện dưới đây là phân tích tĩnh, không khẳng định production đã xảy ra sự cố. Line range chỉ là mốc baseline, cập nhật khi HEAD đổi.

| ID | Mức | Evidence / file baseline | Kỳ vọng |
|---|---|---|---|
| V6-01 | P0 | `curriculum.service.js:508–595`, `lessonHtmlDrive.service.js`, `drive-complete-lesson-html.js:68–90`: xóa file cũ trước commit | Không làm hỏng pointer đã công bố |
| V6-02 | P0 | `Lessons.jsx:170–320`: catch save reload và dirty=false, openEditor chưa gắn đầy đủ scope | Giữ bản sửa, không ghi nhầm, cảnh báo rời trang |
| V6-03 | P0 | `courseHistory.js:11–28`, `classes.service.js:178–249`, `Reports.jsx`, `drive-complete-submission.js:230–285`: thiếu mốc thời gian và scope khóa | Không nhầm khóa, không xóa ngoài phạm vi |
| V6-04 | P1 | `submissionAdmin.js`, `submissions.service.js`, `drive-complete-submission.js`: nhiều file cùng attempt, helper chỉ promote một | Giữ toàn bộ file của attempt mới nhất còn lại |
| V6-05 | P1 | `dashboardStats.js:125–170`, `classAnalytics.js`, `submissionTracking.js`, `classReview.js`: nghĩa khác nhau của báo cáo | Chỉ số đúng phạm vi và tên gọi |
| V6-06 | P1 | `Settings.jsx:155–205`: export 3 nhóm, giới hạn, fallback metadata không báo lỗi | Backup có manifest, cảnh báo thiếu, không gọi metadata là file backup |
| V6-07 | P1 | `StudentHistoryModal.jsx:1–105`: báo cáo max 50, chưa có Drive/pastCourses | Lịch sử admin đầy đủ theo scope, lazy load |
| V6-08 | P2 | `AnalyticsPage.jsx:82–120`, `analyticsData.js`: đọc học sinh lần hai và reports không sử dụng | Truy vấn đúng nhu cầu, race guard |
| V6-09 | P2 | `Reports.jsx:229–318` listener max 400, reports.service, submissions.service: history thiếu phân trang | Không nhầm tải một phần thành đầy đủ |
| V6-10 | P1 privacy | `firestore.rules:871–884` active student document public get, có thể chứa pastCourses/links; report access cần audit | Không mở rộng exposure; dữ liệu riêng tư admin-only ở backend |
| V6-11 | P1 | `Reports.jsx:229–318` snapshot không có generation, delete dựa vào snapshot; adminPanelData snapshot cache epoch chưa xử lý mọi race cùng epoch | Không dùng request cũ để ghi UI/cache/hành động |
| V6-12 | P1 | `drive-list-my-submissions.js`, `submissionStudentNotes.js`: group theo lessonKey, không rõ course scope | Học sinh chỉ xem đúng khóa hiện tại; không giả định chọn tên xác thực danh tính |

P0 = rủi ro mất/nhầm dữ liệu, ưu tiên tái hiện bằng fixture trước. P1 = lỗi nghiệp vụ/riêng tư đáng kể. P2 = tối ưu. Không coi PASS CI là nghiệm thu UI/production.

## 3. Kiến trúc phạm vi dữ liệu dùng chung (V6.0)

Khái niệm `ClassScope`: classCode chuẩn hóa từ source hiện hành; `CourseScope`: current, một history entry có định danh ổn định nếu đã có, hoặc unknown; `SessionScope`: lessonKey chuẩn hóa Lnn, tương thích Bnn legacy. `StudentScope`: student.id (không dùng tên để join). Đây là hợp đồng logic đề xuất, không mặc nhiên tạo collection/field. Dùng helper thuần và adapter ở các service hiện có; không dựng global state framework mới.

### 3.1 Phân loại khóa học

- Kiểm kê thực tế cách admin chỉnh chương trình, thêm khóa đã học, field currentCourseStartedAt, history.startedAt/endedAt, pastCourses; `switchClassCourse` tồn tại nhưng không dùng trong UI hiện tại. Không tự gọi lại hàm đó.
- Với mốc thời gian tin cậy, dùng cửa sổ không giao nhau `[start, end)`; một bản ghi tại mốc chuyển khóa chỉ thuộc một khóa. Dùng Timestamp/server time và timezone nhất quán; xác nhận quy ước legacy trước khi đổi helper. Không dùng index mảng làm định danh bền vững khi history có thể bị xóa/reorder.
- Với lớp có nhiều khóa nhưng thiếu ngày bắt đầu/kết thúc, không suy diễn từ mã L09, tên chương trình hoặc ngày thêm lịch sử. Phân loại `unknown`, ghi lý do; đọc admin có thể thấy nhóm “Chưa xác định khóa”, không được dùng nhóm này cho KPI hiện tại hoặc thao tác xóa theo khóa. Lớp chỉ có một khóa và dữ liệu rõ ràng có thể sử dụng adapter tương thích, ghi căn cứ. Invalid key không được fallback sang all trong thao tác ghi.
- Thêm khóa đã học chỉ là khai báo lịch sử bài học; không tự suy ra đó là một lần chuyển khóa thật. Học sinh vẫn xem bài học cũ như hiện tại, không xem báo cáo/file/link cũ qua UI.
- Nếu cần courseRunId hoặc index/schema mới để bảo đảm đúng trên nhiều khóa, lập ADR và migration dry-run: mapping chắc chắn/không chắc chắn, số bản ghi, quy tắc legacy, chi phí, rollback, backup và quyền truy cập. **Dừng chờ owner duyệt** trước khi đổi schema/index/rules hoặc backfill. Không mặc định mọi record có courseRunId.

### 3.2 Xóa báo cáo và cập nhật snapshot học sinh

- Phạm vi delete gồm classCode, studentId, courseScope đã xác định, lessonKey và ID cụ thể. Lưu immutable payload lúc mở confirm, không lấy bộ lọc đang đổi lúc bấm xác nhận. Hộp thoại hiển thị lớp/khóa/buổi/số báo cáo/file, phân biệt metadata và file Drive.
- Không dùng toàn bộ classReports hay danh sách truncated để suy luận bản ghi mới nhất. Truy vấn đúng student/class/course, xác minh bản kế tiếp hoặc kết luận thực sự không có. Khi chưa đủ thông tin: không xóa theo khóa mơ hồ; không gán tiến độ 0 hay lấy khóa khác. Với trường hợp không có report còn lại, phân biệt dữ liệu tiến độ do admin nhập với snapshot do report tạo, trình owner quy tắc reset nếu chưa có nghiệp vụ rõ.
- Tái kiểm tra latestReportId trước khi update; concurrent submission mới không bị ghi đè. Ưu tiên transaction cho metadata cùng Firestore; thao tác nhiều nhóm thất bại một phần phải báo chính xác phần đã commit, retry idempotent. Không coi nhiều batch là một transaction. Không xóa file vật lý Drive khi chỉ xóa metadata.
- Kiểm tra cả báo cáo của khóa lịch sử, khóa trùng L09/B09, record thiếu timestamp, lớp đổi scope trong lúc modal mở, học sinh gửi báo cáo mới khi admin xóa, trường hợp không còn report trong 400 bản đã load nhưng vẫn có record cũ.

### 3.3 Nộp bài nhiều file

- Backend `drive-complete-submission` coi tất cả file cùng attempt là một lần nộp. Nhóm theo class + student + course + normalized lesson. Chỉ attempt mới nhất còn file hợp lệ có `isLatest=true` cho **tất cả** file còn lại của attempt đó; xóa một file trong attempt mới nhất không được promote attempt cũ khi còn file mới. Khi xóa toàn bộ attempt mới, promote mọi file còn lại của attempt kế trước; không đổi nhóm khác. Dữ liệu legacy thiếu attempt/course -> đánh dấu không đủ căn cứ, không sửa hàng loạt.
- Kiểm tra server create/complete/list, school pack (bản copy Drive), latest query Dashboard, Student notes, Admin report/file list cùng contract. Không đổi tên/thư mục Drive hay xóa school pack cũ tự động. Hiện query backend group class/student/lesson không phân biệt khóa; nếu chưa thể xác định an toàn với schema hiện tại, khóa phần thao tác nguy hiểm và đề xuất migration riêng.
- Tạo fixture 2 khóa cùng L09, 2 học sinh, attempt 1 có 2 file, attempt 2 có 3 file; xóa một file, xóa hết attempt 2, duplicate completion, concurrent upload và delete. Xác minh đúng tập ID, không chỉ count.

### 3.4 Safe HTML Save & draft (V6.0 bắt buộc; revision UX V6.4)

1. Chụp snapshot chương trình, lesson IDs, revision nếu có; xác minh user admin và scope còn đúng. Không dùng selectedProgramId mới với lesson state cũ. Request load/editor gắn programId + generation; stale response không mở editor. Chặn edit/switch/create/delete trong lúc save hoặc dùng immutable save snapshot + guard rõ.
2. Stage upload HTML mới, xác minh file size/parent/ownership, giữ file và pointer cũ. Không gửi previousFileId để server xóa trước commit. Khi đổi Drive → inline cũng không xóa trước commit. Khi upload lecture OK nhưng exercise fail, giữ pointer cũ. Không dùng HTML hydrate lỗi như nội dung rỗng hợp lệ.
3. Commit metadata Firestore atomically trong phạm vi có thể, kiểm tra concurrent revision (đề xuất owner nếu cần field mới); nếu commit fail hoặc kết quả không chắc chắn, đọc lại authoritative state. Giữ nguyên file cũ và draft; không xóa file mới khi chưa biết có được tham chiếu hay không. Không tự reload ghi đè draft hoặc dirty=false khi thất bại.
4. Sau commit xác nhận pointer mới, chỉ cleanup file cũ sau khi chứng minh không còn tham chiếu; nếu cleanup fail, báo trạng thái saved + cleanup pending (không báo lưu thất bại). Ưu tiên giữ file cũ để rollback, cleanup có kiểm soát; không chạy mass delete. Có danh sách pending/orphan để admin kiểm tra thủ công, không expose ID nhạy cảm public.
5. Hủy trang nội bộ, back/forward, đóng modal, chọn chương trình, tạo chương trình và đóng tab phải phân biệt dirty đã apply và nội dung đang edit chưa apply. Dùng confirm hiện có hoặc router guard phù hợp; beforeunload chỉ hỗ trợ rời trang thật, không đủ cho SPA. Không tự động lưu lên server nếu chưa có chủ trương.
6. Draft cục bộ: khóa theo admin identity + program + lesson + revision, ưu tiên IndexedDB nếu đã có hoặc native API, không chứa secrets, không nhét HTML lớn vào localStorage; hỗ trợ quota/error, explicit restore/discard; không overwrite version mới, xác nhận nếu revision khác. Có nút “Khôi phục bản nháp” trong editor hiện tại (UI bổ sung cần duyệt). Clear local drafts chỉ xóa đúng scope sau xác nhận; logout không làm lộ bản nháp của phiên khác. Khi save fail giữ draft và khả năng retry. File <=2MB là quy ước tài liệu của owner, không tự hạ/nâng giới hạn kỹ thuật hiện có; giữ ngưỡng overflow Drive đang dùng (750 KiB theo flags), kiểm tra config thật.

## 4. V6.1 — Student History 2.0

Mở rộng `StudentHistoryModal.jsx` từ nút Xem lịch sử hiện tại ở Students/Reports. Không thêm menu hoặc route mới. Prototype tab Tổng quan / Báo cáo / Bài nộp / Khóa đã học là đề xuất, chưa duyệt. Trước khi thêm khối đáng kể, owner duyệt HTML. Nếu chưa duyệt, có thể triển khai helper/query/tests độc lập, không thay UI production.

| Tab | Nội dung | Hành vi |
|---|---|---|
| Tổng quan | Tên, lớp, chương trình, buổi, dự án, tiến độ, trạng thái, link hiện tại | Dùng dữ liệu đã có; không đọc mọi history khi mở |
| Báo cáo | Chọn khóa, timeline theo buổi, latest report, chi tiết, tiến độ qua các buổi | Lazy load, phân trang, mỗi buổi dùng report mới nhất hợp lệ, không nội suy điểm thiếu |
| Bài nộp | Khóa/buổi, attempt, tất cả file, tên file, thời gian, link Drive | Chỉ admin; tải theo student+class và scope, không tải cả lớp rồi lọc nếu query phù hợp |
| Khóa đã học | Chương trình, số buổi đã học, trạng thái, snapshot dự án cũ nếu có | Không giả định đã hoàn thành nếu thiếu dữ liệu; thiếu snapshot hiển thị “Chưa có dữ liệu” |

- Lịch sử phải theo student ID thật; không hợp nhất hai học sinh cùng tên. Không tuyên bố cross-class nếu hệ thống chưa có identity ổn định giữa lớp.
- Loading/empty/error/retry riêng từng tab, đóng modal cleanup listener; chuyển học sinh/khóa nhanh không lẫn dữ liệu. Giữ focus trap, keyboard, dark mode, responsive; dùng components V4. Biểu đồ đơn giản bằng CSS/SVG hoặc lib sẵn có; không cài dependency.
- Privacy gate: public `students`/`reports` hiện có thể đọc document theo rules; Firestore không ẩn từng field. Không copy dữ liệu private vào document public, không gửi file ID/token/link cũ qua student API. Có thể đề xuất public roster tối thiểu và private history/admin query tách biệt, nhưng cần owner duyệt rules/schema và migration trước. App Check không xác thực người đang chọn tên. Không hứa chống mạo danh tuyệt đối với mã lớp + tên; giữ trải nghiệm đơn giản và báo trade-off. Khi chưa sửa backend, ghi rõ giới hạn, không đánh dấu privacy PASS.

## 5. V6.2 — Class Session Context

Mục tiêu: từ Tổng quan sang Báo cáo/Học sinh/Bài giảng/Mini game/Bài nộp không phải chọn lại lớp nhiều lần. Tận dụng router/query và `adminUiState.js`; không tạo sidebar, global picker hoặc menu mới. Kiểm kê route legacy/redirect (`/admin/reports`, `/admin/submissions` redirect...), tham số class/lesson hiện có trước khi thêm tên mới.

- Thứ tự ưu tiên: explicit URL hợp lệ > thao tác người dùng hiện tại > context phiên hợp lệ > mặc định cũ. URL invalid/archived/hidden không tự đổi sang lớp khác một cách âm thầm; hiển thị lựa chọn hợp lý. Context nhớ classCode, programId và lessonKey chỉ khi hợp lệ, không chứa tên học sinh. Dùng sessionStorage best effort, clear khi logout, không lưu student context chung.
- Link từ dashboard tới báo cáo phải đúng lớp/buổi đang hiển thị; link từ hồ sơ về báo cáo giữ scope; Lessons gợi ý chương trình tương ứng nhưng không tự chuyển nếu dirty; Mini game chỉ gợi ý lớp active và không tự start/điểm danh; không ghi buổi học khi điều hướng. Khi teacher đổi buổi, xác thực context mới, không tự đổi filter lịch sử đã chọn rõ ràng.
- Preserve URL, browser back/forward, refresh, deep link, alias và flags. Test lớp A -> report L09 -> students -> lessons -> game -> back; lớp lưu trữ, scope stale, URL override, storage blocked và logout.

## 6. V6.3 — Smart Report Workflow

Mở rộng chức năng Copy cả lớp trong Reports; không xây hệ thống gửi Zalo hoặc AI tự động, không gửi dữ liệu ra bên ngoài. UI thêm lựa chọn export trong vùng hành động hiện có; default vẫn copy format hiện tại để tránh phá workflow. Duyệt HTML trước khi đưa UI mới vào production.

| Chế độ | Kết quả |
|---|---|
| Báo cáo hiện tại | Report mới nhất theo student và buổi được chọn, giữ format đang dùng |
| So sánh | Tiến độ báo cáo mới nhất buổi trước có dữ liệu và buổi được chọn trong cùng khóa; hiện rõ mã hai buổi |
| Cần hỗ trợ | Trạng thái chuẩn “Cần hỗ trợ”, thêm khó khăn thực tế nếu có |
| Chưa nộp | Phân biệt thiếu report, thiếu file, thiếu cả hai; chỉ tính nghĩa vụ áp dụng của project/exam |
| AI-ready | Văn bản có cấu trúc, dễ copy vào ChatGPT thủ công; không tự viết nhận xét/infographic, không gọi API |
| CSV | UTF-8 (BOM nếu cần Excel), escape CSV/quote/newline và formula injection (=,+,-,@, tab/CR), cột scope rõ |

Contract xuất: lớp, khóa, buổi, thời điểm export, trạng thái phạm vi (complete/partial/unknown), số học sinh đủ/thiếu/không áp dụng, mỗi học sinh ID nội bộ (không mặc định xuất ID trong text), tên hoặc alias A/B theo lựa chọn, dự án, tiến độ hiện tại (%), buổi đối chiếu, tiến độ trước (%), chênh lệch **điểm phần trăm**, giai đoạn, trạng thái, đã làm, mục tiêu, khó khăn, trạng thái file, thời điểm gửi. Link GitHub/Canva/Slides/other chỉ tùy chọn khi admin yêu cầu, không tự đưa link/file cũ ra AI-ready. Không xuất token/secrets. Default AI-ready alias hoặc tối thiểu thông tin cá nhân; owner xem preview trước copy, không tự gửi. Không suy diễn vắng mặt khi không nộp; chỉ ghi “chưa có báo cáo” nếu query đầy đủ, hoặc “chưa xác minh” nếu partial/error.

Ví dụ fixture: A L08=30%, L09=65% => +35 điểm %; B L08 thiếu => “Không có mốc so sánh”; C L08=60%, L09=50% => −10 điểm %; D không report, có file => thiếu report (nếu áp dụng); E exam không yêu cầu report => không áp dụng. Bản cũ không được lẫn với khóa hiện tại dù trùng L09. Nếu bộ lọc tìm tên/trạng thái đang áp dụng, ghi rõ export theo kết quả lọc hay cả lớp; cho lựa chọn rõ, không thay âm thầm. Giữ nguyên `Copy cả lớp` cho người dùng quen thao tác.

## 7. V6.4 — Curriculum Reliability (phần UX sau safe-save)

Giữ layout danh sách bài giảng, editor/preview và upload hiện tại. Thêm thông tin nhỏ trên card (chỉ nếu đã duyệt): nội dung/bài tập/tài nguyên có hay chưa, ngày chỉnh sửa nếu dữ liệu thật có, dirty/saved/error, cảnh báo số buổi trùng (kiểm tra cả lesson archived theo nghiệp vụ). Không tạo template mới, không nhúng code JS vào nội dung bài học. Revision trước hết là metadata/so sánh bản đang sửa với bản đã lưu, không xây version-control server mới nếu chưa duyệt schema. Kiểm tra tài nguyên theo yêu cầu thủ công, lazy, không fan-out mỗi lần mở trang; không đánh dấu file hỏng chỉ vì offline/quyền truy cập. Bảo toàn HTML gốc, tài nguyên, hình, lesson ID, flags, thứ tự và legacy formats. Kiểm thử file nhỏ, gần ngưỡng overflow, lớn hợp lệ, tài nguyên thiếu, hydrate lỗi, save retry.

## 8. V6.5 — Analytics, Report & Submission query optimization

- Giữ layout thống kê. `Dashboard` hiện dựa lastReportedAt/hasLastReport, `Reports` dựa đúng lesson, `Analytics` dựa stale 7 ngày. Không đánh đồng ba khái niệm. Contract: submittedThisSession / missingThisSession / staleReport / notApplicable / unknown; stale chỉ từ report của khóa hiện tại, thời gian mặc định 7 ngày theo config; nếu cần thay nghĩa KPI, owner duyệt label/logic, không tự sửa công thức không liên quan.
- `classAnalytics.js` sử dụng STATUSES và needsSupport hiện có, không tính câu mặc định là khó khăn, giữ unknown legacy có nhãn. Cùng fixture phải cho Dashboard, Reports, Analytics kết quả nhất quán theo từng định nghĩa. File hoàn thành theo tập attempt mới nhất đúng khóa, không theo số lượng file.
- ANL-03/04/05: dùng `base.students` khi đủ coverage và phù hợp phạm vi; không đọc lại vô điều kiện; nếu cache thiếu scope/có limit, query đúng phần thiếu. Không gọi `listReportsByClass` nếu caller không dùng; feedback flag false không query feedback. Request generation/epoch cả cache và component; stale result không commit state, clear inflight đúng request. Reports loadSnapshot cũng phải scope guard; phân biệt listener error và ready thật.
- RPT-04/SUB-03: cursor pagination ổn định (submittedAt + document id tie-breaker nếu phù hợp), page 20–50 đề xuất, không tăng limit vô hạn; chỉ realtime cho dữ liệu buổi hiện tại nếu có ích, history on demand. Giữ báo cáo/file cũ khi refresh fail, báo partial/stale, không tính missing từ trang chưa tải hết. Index mới nếu cần: mô tả query/index, test emulator, xin duyệt trước deploy. Không làm index migration ẩn.
- Performance: so baseline V4.5.1 332.95 kB gzip (số ghi trong docs, cần build lại HEAD); ghi initial entry/preload static dependency graph trước/sau, đo cùng env. Không preload CodeMirror; không thêm dependency. Đo document reads hoặc mock call-count/fixture ghi rõ loại số đo; nếu không đo thật ghi NOT RUN. Mục tiêu giảm query thừa có test; target initial gzip không tăng >5% so baseline V6.0 nếu không có lý do được duyệt. Không công bố Lighthouse 90+ hay read reduction khi chưa đo.

## 9. V6.6 — Backup & Data Health

Mở rộng `Settings.jsx` mục Dữ liệu & bộ nhớ đệm hiện có; không tạo trang admin mới. Backup là export read-only, không restore tự động. Hỗ trợ phạm vi lớp hoặc toàn bộ theo owner duyệt. Nội dung cần có: classes, students, curriculum program + lessons + resources pointers (và HTML nếu truy cập được), reports, submissions metadata, history snapshots nếu được phép, game/session data chỉ khi thuộc phạm vi owner xác nhận. Không export secrets, session tokens, auth credentials, upload URLs, admin token, env, dữ liệu game nhạy cảm không cần thiết. Không lấy data public cho private backup.

- JSON schema version mới (định dạng file export, không phải database schema) + manifest: timestamp UTC, display timezone, app version/commit nếu có, scope, per-collection count, pagination complete, skipped/failed records và lý do, file metadata vs content flags, checksum SHA-256 từng payload nếu khả thi, overall status COMPLETE/PARTIAL/FAILED. Không silent fallback `getCurriculumProgram(...).catch(() => program)` mà ghi incomplete. Có cảnh báo limit nếu chưa có cursor; không ghi COMPLETE khi đạt cap và không xác minh còn trang. Nếu dataset thay đổi khi export, ghi snapshot consistency limitation; không gọi export nhiều collection là point-in-time backup.
- File metadata ≠ file content. Không download hàng loạt Drive nhị phân mặc định; nếu cần full media backup, đề xuất job riêng, size/cost/quota/rights. Tài liệu xuất có thể chứa thông tin học sinh, hiển thị cảnh báo lưu an toàn, không commit backup vào repo.
- Health check thủ công trong settings: Firebase connectivity/permission, Drive existing health (phân biệt cấu hình với khả năng đọc thật), HTML pointer reference (chỉ kiểm tra phạm vi người dùng chọn), lỗi hydrate; không scan tất cả Drive liên tục. Không tự sửa/xóa file orphan hoặc ghi production trong quá trình check.
- Fixture test backup > limit, missing Drive HTML, một program fail, offline, report pagination, empty collection hợp lệ, manifest count và checksum; dry-run restore validation chỉ nếu cần, không tạo tính năng restore UI.

## 10. Kế hoạch thực thi và gate

| Phase | Scope | Điều kiện hoàn thành |
|---|---|---|
| V6.0A | Xác minh HEAD, issue evidence, baseline, fixture/test | Tài liệu audit, repro hoặc NOT RUN có lý do |
| V6.0B | Safe save, draft preservation, report/delete, attempt, scope/race | P0 không còn repro trên fixture; blocker schema/rules được tách |
| V6.1 | Student History query + UI sau duyệt | Admin history đúng phạm vi, privacy gate |
| V6.2 | Context giữa module | URL/deep link/back/logout test |
| V6.3 | Report export | Fixture exact output, không rò dữ liệu |
| V6.4 | Curriculum UX nhỏ | Visual acceptance và safe-save regression |
| V6.5 | Analytics/query | Scope test, call count/build comparison |
| V6.6 | Backup/health | Manifest, read-only, partial/error test |
| V6.7 | Release verification | Regression matrix, CI, manual smoke test fixture, review owner |

Agent có thể triển khai V6.0A và V6.0B an toàn ngay, rồi các phần backend/helper/test không làm đổi contract. Không phải dừng hỏi từng file. Phần UI bổ sung đáng kể cần duyệt reference; phần schema/rules/index/identity/migration cần ADR và owner approval; không thực hiện production writes, push main/deploy tự động. Nếu owner duyệt một nhóm, chỉ làm nhóm đó và cập nhật checkpoint; không biến blocker thành lý do sửa lan. Nếu lỗi P0 không giải được do thiếu dữ liệu, báo BLOCKED, đề xuất guard an toàn, không gắn ACCEPTED. Mỗi phase commit riêng trên feature branch nếu môi trường cho phép; không reset/rebase/xóa working tree của owner. Kiểm tra branch protection không thay đổi cài đặt repo.

## 11. Test, vận hành, báo cáo cuối phase

Đọc package.json và CI thực tế: npm test, lint, migration dry-run, rules emulator, build/analyze, security gate; dùng script đúng tên hiện có. Nếu cổng emulator bận, dùng config tạm ngoài repo, không tắt system process. Test trên fixture synthetic, không ghi lớp thật, không gọi Drive thật để delete. Mock Drive/Firestore failure injection, emulator với rules/index hiện hành; nếu cần Netlify functions mock, test hợp đồng request/response. Không thêm dependency test nếu có thể dùng Vitest/happy-dom sẵn có; E2E browser khi môi trường hỗ trợ. Test desktop 1440, tablet 1024, breakpoint 700/701, mobile 390/320, light/dark, keyboard, contrast. Screenshot synthetic, không chứa tên/link học sinh thật.

Tạo `docs/v6/BASELINE.md`, `ISSUE_REGISTER.md`, `IMPLEMENTATION_PLAN.md`, `DECISIONS.md`, `REGRESSION_MATRIX.md`, `PERFORMANCE_RESULTS.md`, `CHANGELOG.md`, `RELEASE_CHECKLIST.md`, `HANDOFF.md`. Mỗi issue: ID, severity, status OPEN/REPRODUCED/FIXED_TESTED/DEFERRED/BLOCKED, path:line ở HEAD, fixture/command, actual/expected, diff, risk, acceptance, rollback. Ghi exact commit, branch, working tree, test command + exit code + counts, log lỗi, phép đo chưa chạy. Không ghi test PASS chỉ từ đọc code. Bằng chứng raw phù hợp, không đưa PII vào git. Handoff chứa phase hoàn thành, phase tiếp theo, outstanding issues, approvals, rollback commit và data rollback limitations. Checkpoint V6.0A_READY, V6.0B_READY_FOR_REVIEW, V6.x_READY_FOR_REVIEW, V6.7_READY_FOR_RELEASE_DECISION; chỉ owner đặt V6_ACCEPTED. Rollback code bằng revert commit cụ thể; dữ liệu/Drive không tự rollback theo code, giữ pointer cũ/file cũ và manifest để xử lý có kiểm soát. Không xóa data production để rollback.
