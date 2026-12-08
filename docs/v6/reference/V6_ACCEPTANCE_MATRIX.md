# V6 — Acceptance & Regression Matrix

Baseline `6418b51ed6732d6f4e86033b5322c24a8f4a5405`. Đây là **kịch bản cần chạy**, chưa phải kết quả test. Tất cả mặc định NOT RUN. Khi thực hiện ghi actual, command, exit code, commit, evidence và PASS/FAIL/BLOCKED/NOT RUN. Synthetic fixture duy nhất, không dùng lớp thật để ghi. Các ID dưới đây là tiêu chí tối thiểu, Agent thêm regression khi phát hiện lỗi.

| ID | Fixture / thao tác | Expected | Mức |
|---|---|---|---|
| SAVE-01 | Inline → Drive, upload OK, Firestore fail | Pointer cũ đọc được, draft giữ nguyên, không xóa file cũ | P0 |
| SAVE-02 | Drive → inline, Firestore fail | File cũ không bị xóa | P0 |
| SAVE-03 | Lecture upload OK, exercise upload fail | Metadata cũ còn, draft giữ, không báo đã lưu | P0 |
| SAVE-04 | Commit timeout, thực tế đã commit | Đọc lại pointer trước cleanup, không xóa file đang tham chiếu | P0 |
| SAVE-05 | Commit OK, cleanup fail | Saved + cleanup pending, file mới đọc được | P1 |
| SAVE-06 | Hydration lỗi, HTML rỗng | Không ghi đè bản gốc | P0 |
| SAVE-07 | Mở editor A, đổi chương trình B trước khi A hoàn tất | Không mở hoặc lưu A sang B | P0 |
| SAVE-08 | Edit mới chưa Apply, rời modal/route/tab, tạo chương trình | Cảnh báo và giữ đúng draft; không bỏ âm thầm | P0 |
| SAVE-09 | Lưu lỗi, reload/retry | Draft vẫn có, retry không ghi nhầm chương trình | P0 |
| SAVE-10 | Hai tab chỉnh cùng bài, revision khác | Không overwrite im lặng; conflict rõ | P1 |
| SAVE-11 | Storage quota/blocked, logout/login | Không crash, cảnh báo, không lộ draft phiên khác | P1 |
| SCP-01 | 2 khóa cùng L09, record đúng thời điểm | Mỗi bản ghi chỉ thuộc một khóa | P0 |
| SCP-02 | Timestamp đúng ranh giới | Không đếm đôi, quy tắc [start,end) nếu đã duyệt | P0 |
| SCP-03 | Thiếu start/end, invalid history key | Unknown, không fallback all cho delete/current KPI | P0 |
| SCP-04 | Lớp legacy chỉ 1 khóa | Tương thích hành vi hợp lệ hiện có | P1 |
| SCP-05 | Thêm khóa đã học không phải chuyển khóa | Không tự reset dự án, roster hoặc báo cáo | P0 |
| RPT-01 | Xóa cả buổi L09 khóa hiện tại | Bản ghi khóa cũ cùng L09/B09 không đổi | P0 |
| RPT-02 | Xóa latest, report kế tiếp ngoài 400 record tải | Query đúng phạm vi, không lấy khóa khác/khẳng định không có khi thiếu data | P0 |
| RPT-03 | Học sinh gửi report mới trong lúc admin xóa | Snapshot mới không bị ghi đè | P0 |
| RPT-04 | Đổi filter sau khi mở confirm | Xóa đúng tập ID đã xác nhận, hoặc chặn nếu scope đổi | P0 |
| RPT-05 | Xóa file metadata thành công, report fail | Báo partial đúng, retry an toàn | P1 |
| RPT-06 | Không còn report trong khóa | Xử lý snapshot theo quy tắc được duyệt, không giữ giá trị sai im lặng | P0 |
| SUB-01 | Attempt 1: 2 file; attempt 2: 3 file, xóa 1 file attempt 2 | 2 file còn lại latest, attempt 1 vẫn cũ | P0 |
| SUB-02 | Xóa tất cả attempt 2 | Cả 2 file attempt 1 latest | P0 |
| SUB-03 | Hai khóa/hai học sinh/cùng mã L09 | Không đổi flags nhóm khác | P0 |
| SUB-04 | Complete retry, upload đồng thời delete | Không tạo trùng hoặc ghi đè kết quả mới | P1 |
| SUB-05 | Xóa metadata | File Drive vật lý không bị xóa, school pack không đổi ngoài nghiệp vụ đã duyệt | P0 |
| SUB-06 | Student notes khóa mới | Không hiển thị file/tên/link khóa cũ; unknown có guard | P1 |
| HIS-01 | Mở hồ sơ, 60+ reports, chuyển tab | Lazy load, load more, không báo count trang là total | P1 |
| HIS-02 | Chuyển nhanh học sinh A→B | Không hiển thị data A ở B | P1 |
| HIS-03 | Hai HS cùng tên, khác ID | Không hợp nhất | P1 |
| HIS-04 | Khóa cũ thiếu snapshot | Hiển thị chưa có dữ liệu, không tạo giả | P1 |
| HIS-05 | Roster public + private data | Admin-only backend kiểm chứng bằng rules/API tests; nếu chưa duyệt privacy migration ghi BLOCKED | P1 |
| CTX-01 | Dashboard L09→Reports→Students→Lessons→Game→Back | Scope đúng, không tự ghi buổi/game | P1 |
| CTX-02 | URL explicit khác sessionStorage | URL hợp lệ thắng context | P1 |
| CTX-03 | Archived/invalid/stale scope | Không tự chuyển nhầm lớp, lựa chọn rõ | P1 |
| CTX-04 | Lessons dirty, context yêu cầu đổi chương trình | Confirm hoặc block, không mất draft | P0 |
| CTX-05 | Logout, blocked storage, legacy route | Clear context, fallback an toàn, link cũ hoạt động | P1 |
| EXP-01 | A 30→65, B thiếu trước, C 60→50 | +35 điểm %, không có mốc, −10 điểm %; cùng khóa | P1 |
| EXP-02 | Thiếu report/file/exam not applicable | Phân loại đúng, không suy ra vắng mặt | P1 |
| EXP-03 | Partial/error/truncated | Preview cảnh báo; không khẳng định thiếu/đủ khi chưa xác minh | P1 |
| EXP-04 | CSV dấu phẩy/quote/newline/công thức độc hại | CSV đúng, chặn formula injection | P1 |
| EXP-05 | AI-ready default | Không gửi mạng/API, tối thiểu PII, không link private mặc định | P1 |
| EXP-06 | Copy cả lớp cũ, filter tìm tên | Format cũ giữ nguyên; phạm vi copy rõ | P1 |
| ANA-01 | Flags feedback off | 0 feedback queries; không tải report unused | P2 |
| ANA-02 | Base cache đủ scope/thiếu scope | Không đọc trùng khi đủ; bổ sung đúng khi thiếu | P2 |
| ANA-03 | Force refresh, request cũ hoàn tất sau | Cache/UI không ghi đè | P1 |
| ANA-04 | Report cũ nhưng chưa nộp buổi này | Dashboard/Reports/Analytics đúng định nghĩa, không đánh đồng | P1 |
| ANA-05 | Default difficulty, 5 trạng thái, unknown legacy | Thống kê đúng và không regression V5 | P1 |
| ANA-06 | Listener error, page cap, offline | Unknown/partial/stale, không đếm thiếu sai | P1 |
| BKP-01 | Dataset vượt cap, pagination | Count đúng hoặc PARTIAL rõ | P1 |
| BKP-02 | 1 chương trình hydrate fail, Drive thiếu HTML | Manifest ghi lỗi, không COMPLETE | P1 |
| BKP-03 | Export lớp / toàn bộ | Đúng scope, không chứa tokens/secrets | P1 |
| BKP-04 | Checksum, count, empty collection | Manifest xác minh được, empty hợp lệ | P2 |
| BKP-05 | Health offline/permission denied | Phân biệt trạng thái, không tự xóa/sửa file | P1 |
| REG-01 | Mã lớp/alias/chọn tên, deep links | Không thêm bước; route cũ hoạt động | P0 |
| REG-02 | Đổi buổi, mở bài hiện tại, bài cũ read-only | Đúng quyền và hành vi hiện có | P0 |
| REG-03 | Báo cáo, gửi file Drive, cập nhật dự án | Workflow cũ không regression | P0 |
| REG-04 | Spy join/exit/reconnect, điểm danh rỗng | Không mất roster, không đổi luật | P1 |
| REG-05 | Các game đang bật, flag Showdown/code/feedback tắt | Giữ nguyên flags và chức năng | P1 |
| REG-06 | 1440/1024/701/700/390/320, light/dark | Không tràn, keyboard/focus, layout V4 giữ nguyên | P1 |
| REG-07 | Build initial JS | Không preload editor, gzip baseline ± budget đã duyệt | P2 |
| REG-08 | Lint, unit, migration dry-run, rules emulator, build, audit gate | PASS hoặc BLOCKED có nguyên nhân; không che fail | P0 |

## Fixture quy ước

Mã `DEMO-V6-A`, `DEMO-V6-B`, student `s-a`, `s-b`, hai course windows không giao nhau có ngày synthetic; một record không timestamp; hai attempt nhiều file; hai chương trình có lesson ID khác nhau; mock Drive cũ/mới, Firestore commit fail/timeout và latestReportId thay đổi. Không tạo các fixture này trên project production. Mỗi test xóa/lưu assert ID/pointer/state chính xác trước/sau, không chỉ tổng số.

## Release gate

Không release khi P0 chưa xử lý hoặc chưa có guard được owner chấp thuận. Các P1/P2 deferred phải ghi lý do, impact, workaround, phase dự kiến. Privacy không được gắn PASS nếu chỉ ẩn UI. Không đánh dấu V6_ACCEPTED từ CI. Owner quyết định sau review bằng chứng và smoke trên fixture/staging.
