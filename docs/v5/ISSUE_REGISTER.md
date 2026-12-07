# V5 — Sổ issue

Baseline: `0374d21aa8f09c7754cf9cd085a4de23ffef15da`. Ngày: 08/12/2026.

Trạng thái `chưa tái hiện` nghĩa là đã thấy trong source, chưa chạy thao tác đó trên UI hay dữ liệu test. Không có issue nào trong sổ này được đánh dấu đã tái hiện, trừ HOT-01 là test tự động đã chạy lại.

Không sửa source trong V5.0.

## LSN-02 — Lưu nhầm chương trình đang tải

- Severity: P0
- Trạng thái: xác nhận bằng code, chưa tái hiện
- File: `src/pages/admin/Lessons.jsx` dòng 134–155, 236–241, 369; `src/services/curriculum.service.js` dòng 555–595
- Bằng chứng: `onChange` của chọn chương trình chỉ gọi `setSelectedProgramId`. Effect tải bài chỉ bỏ kết quả khi `cancelled`, nhưng không chặn nút Lưu. `handleSave` gọi `saveProgramLessons(selectedProgramId, lessons)` với state hiện tại. `saveProgramLessons` ghi các bài trong mảng và xóa mọi document subcollection không nằm trong mảng.
- Tái hiện đề xuất: sửa vài bài của chương trình A cho đến khi hiện "Lưu thay đổi". Đổi sang chương trình B và bấm Lưu trước khi danh sách B hiện ra. Kiểm tra trên dữ liệu test, không dùng chương trình đang dạy.
- Giải pháp: nút Lưu gắn với id chương trình đã tải xong. Khi `dirty` hoặc đang tải thì không đổi chương trình. Bỏ kết quả tải nếu id không còn là id đang chọn.
- Phạm vi: chỉ màn bài giảng và hàm lưu bài. Không đổi schema.
- Acceptance: không thể ghi bài của chương trình A vào chương trình B. Bài của B không bị xóa vì mảng của A. Test đơn vị mô phỏng đổi id trong lúc state bài chưa đổi.

## LSN-01 — Mất sửa chưa lưu khi đổi chương trình

- Severity: P0
- Trạng thái: xác nhận bằng code, chưa tái hiện
- File: `src/pages/admin/Lessons.jsx` dòng 143–144, 337–340, 369
- Bằng chứng: effect gán `setLessons` và `setDirty(false)` khi tải xong. Không có hộp thoại và không có `beforeunload`. Nút "Lưu thay đổi" chỉ hiện khi `dirty`.
- Tái hiện đề xuất: sửa một bài, áp dụng để hiện nút Lưu, rồi đổi chương trình hoặc tải lại trang mà không bấm Lưu.
- Giải pháp: khi `dirty`, chặn đổi chương trình bằng `ConfirmDialog` sẵn có. Cảnh báo trước khi rời trang.
- Phạm vi: màn bài giảng. Không thêm layout mới.
- Acceptance: đổi chương trình khi còn sửa chưa lưu phải hỏi. Chọn ở lại thì danh sách và cờ `dirty` giữ nguyên. Chọn bỏ thì tải chương trình mới và tắt `dirty`.

## RPT-01 — Xóa báo cáo khôi phục nhầm khóa khác

- Severity: P0
- Trạng thái: xác nhận bằng code, chưa tái hiện
- File: `src/pages/admin/Reports.jsx` dòng 353–355 và 525–528; `src/services/reports.service.js` dòng 214–242; `src/lib/progressReports.js` dòng 104–107
- Bằng chứng: UI lọc `scopedReports` theo khóa. Lệnh xóa một báo cáo lại truyền `remainingReports: classReports`, là mọi báo cáo lớp đang nghe. Service lấy báo cáo mới nhất còn lại của học sinh và ghi đè `latestReportId`, `currentProgressPercent`, `currentStage`, `currentStatus`, `currentDifficulties`.
- Tái hiện đề xuất: trên lớp test có hai khóa. Học sinh có báo cáo khóa cũ và đúng một báo cáo khóa hiện tại. Xóa báo cáo khóa hiện tại. Xem hồ sơ học sinh có bị kéo tiến độ và trạng thái của khóa cũ hay không.
- Giải pháp: truyền các báo cáo còn lại sau khi bỏ bản vừa xóa và sau khi lọc đúng cửa sổ khóa đang xem. Không chọn báo cáo ngoài cửa sổ đó.
- Phạm vi: xóa báo cáo trên admin và snapshot học sinh. Không đổi rules.
- Acceptance: sau khi xóa, `latestReportId` chỉ trỏ tới báo cáo còn lại của đúng khóa. Tiến độ không nhận số của khóa khác.

## RPT-02 — Xóa cả buổi đụng báo cáo khóa cũ cùng mã buổi

- Severity: P0
- Trạng thái: xác nhận bằng code, chưa tái hiện
- File: `src/pages/admin/Reports.jsx` dòng 530–542; `src/lib/progressReports.js` dòng 96–101
- Bằng chứng: nhánh xóa cả buổi gọi `reportsForStudentLesson(classReports, studentId, reviewLessonKey)`. Helper chỉ so học sinh và mã buổi, không biết cửa sổ khóa. Hai khóa có cùng mã buổi thì cả hai bị đưa vào danh sách xóa.
- Tái hiện đề xuất: lớp test có khóa cũ và khóa hiện tại, cùng một mã buổi, cùng một học sinh. Đứng ở khóa hiện tại, xóa cả buổi. Kiểm tra báo cáo khóa cũ của mã buổi đó còn hay mất.
- Giải pháp: nguồn danh sách là `scopedReports`, không phải `classReports`.
- Phạm vi: hành động xóa cả buổi trên tab báo cáo. File Drive của buổi vẫn xóa theo đúng buổi đang xem; không đổi luật xóa file Drive ngoài việc không lấy nhầm báo cáo.
- Acceptance: báo cáo khác khóa, dù trùng mã buổi, còn nguyên.

## RPT-03 — Khôi phục tiến độ không đủ hoặc lấy ngoài cửa sổ 200

- Severity: P0
- Trạng thái: xác nhận bằng code, chưa tái hiện
- File: `src/services/reports.service.js` dòng 91–96 và 237–242
- Bằng chứng: khi không còn bản trong `remainingReports`, batch chỉ xóa `latestReportId` và `lastReportedAt`. Phần trăm, giai đoạn, trạng thái và khó khăn giữ nguyên dù báo cáo đó vừa bị xóa. Listener chỉ lấy 200 báo cáo mới nhất của lớp, nên bản kế tiếp thật sự có thể không có trong mảng.
- Tái hiện đề xuất: xóa báo cáo mới nhất của một học sinh test khi danh sách đã tải không còn báo cáo nào khác của học sinh đó trong đúng khóa. So sánh tiến độ trước và sau.
- Giải pháp: chỉ khôi phục từ báo cáo cùng khóa. Nếu không có bản trong cửa sổ đã tải, không gán số liệu của khóa khác. Ghi rõ trên UI là hồ sơ chưa được tính lại từ bản nằm ngoài 200 dòng, thay vì im lặng giữ số của bản vừa xóa.
- Phạm vi: service xóa báo cáo admin. Không nâng limit và không thêm index trong đợt này nếu chưa được duyệt riêng.
- Acceptance: không còn trạng thái "đã xóa báo cáo mới nhất nhưng phần trăm vẫn là của bản vừa xóa" mà không có thông báo. Không lấy báo cáo khóa khác để lấp chỗ trống.

## LSN-03 — Lỗi lưu bài không khôi phục phía Drive

- Severity: P1
- Trạng thái: xác nhận bằng code, chưa tái hiện
- File: `src/services/curriculum.service.js` dòng 561–595; `src/pages/admin/Lessons.jsx` dòng 244–246
- Bằng chứng: vòng `prepareLessonForSave` chạy trước `batch.commit()`. Nhánh `catch` của `handleSave` chỉ toast và giữ `dirty`. Không đọc lại chương trình.
- Tái hiện đề xuất: trên chương trình test, gây lỗi commit sau khi một phần HTML đã được chuẩn bị lên Drive. Xem UI còn báo chưa lưu trong khi file Drive đã đổi hay không. Không thử trên bài đang dạy.
- Giải pháp: không báo thành công. Sau lỗi, tải lại đúng chương trình đang mở và giữ thông báo lỗi. Không đổi sanitize hay sandbox bài giảng.
- Phạm vi: lưu bài giảng. Không đổi quota Drive.
- Acceptance: sau lỗi, giáo viên không tưởng đã lưu. Màn hình được tải lại từ chương trình đang chọn.

## ANL-01 — Nhóm trạng thái thống kê không khớp constants

- Severity: P1
- Trạng thái: xác nhận bằng code, chưa tái hiện
- File: `src/constants/index.js` dòng 11–18; `src/lib/classAnalytics.js` dòng 113–122; `src/lib/classFinalMode.js` dòng 107–118
- Bằng chứng: `STATUSES` không có `Đang học`. `studentStatusDistribution` lại có nhánh `currentStatus === 'Đang học'`. `Đang học` chỉ là `EXAM_CLASS_STATUS_LABEL` khi hiển thị trạng thái `Chưa bắt đầu` của lớp không dùng tên sản phẩm.
- Tái hiện đề xuất: mở thống kê với học sinh test có trạng thái `Đang làm` và `Chưa bắt đầu`. Xem các em có rơi vào "Khác" hay không.
- Giải pháp: đếm theo `STATUSES`. Nhãn `Đang học` chỉ dùng ở chỗ hiển thị lớp kiểm tra, không dùng làm khóa đếm.
- Phạm vi: biểu đồ phân bố trên `/admin/analytics`. Không đổi giá trị đang lưu trên học sinh.
- Acceptance: mỗi giá trị trong `STATUSES` có một nhóm. Không còn nhóm đếm `Đang học` trên field `currentStatus`.

## ANL-02 — Câu khó khăn mặc định bị tính là cần hỗ trợ

- Severity: P1
- Trạng thái: cơ chế ghi câu mặc định đã có test; badge chưa tái hiện trên UI
- File: `src/constants/index.js` dòng 69; `src/lib/progressReports.js` dòng 7–10; `src/lib/classAnalytics.js` dòng 63–68 và 93–105
- Bằng chứng: `DEFAULT_DIFFICULTIES` là `Chưa có khó khăn gì`. `resolveDifficulties` trả câu này khi trạng thái khác `Cần hỗ trợ` và ô trống. Test `progressReports.test.js` PASS cho việc điền câu này. `classStatusBadge` đếm học sinh có `currentDifficulties` khác rỗng. `needSupport` ở dòng 93 chỉ đếm `currentStatus === 'Cần hỗ trợ'`. Câu chi tiết của mục cần chú ý dùng số thứ hai, trong khi badge dùng số thứ nhất.
- Tái hiện đề xuất: học sinh test gửi báo cáo trạng thái `Đang làm`, để trống khó khăn. Mở thống kê, xem lớp có badge đỏ "Cần hỗ trợ" dù không ai ở trạng thái đó hay không.
- Giải pháp: badge hỗ trợ chỉ khi `currentStatus === 'Cần hỗ trợ'`. Bỏ qua `DEFAULT_DIFFICULTIES`. Câu chi tiết dùng cùng một số với badge.
- Phạm vi: badge và mục cần chú ý của thống kê. Không đổi form báo cáo của học sinh trong đợt này.
- Acceptance: lớp chỉ có câu `Chưa có khó khăn gì` không nhận badge đỏ. Số trên badge khớp câu chi tiết.

## GAM-01 — Điểm danh rỗng không khác chưa có dữ liệu

- Severity: P1
- Trạng thái: xác nhận bằng code, chưa tái hiện
- File: `src/pages/admin/MiniGames.jsx` dòng 166–168 và 192–193; `src/services/minigameAttendance.service.js` dòng 10–23
- Bằng chứng: nếu `presentStudentIds.length` bằng 0 thì trang bỏ qua server và lấy localStorage. Snapshot không có phần tử thì return, không cập nhật state. `fetchMinigameAttendance` bắt mọi lỗi và trả `null`, cùng kết quả với document không tồn tại.
- Tái hiện đề xuất: trên lớp test, bỏ hết người có mặt rồi mở lại trang hoặc nhìn từ tab khác. Danh sách không được về rỗng mà lấy lại bản local cũ.
- Giải pháp: `null` là chưa có document. Mảng rỗng là không ai có mặt và phải được áp dụng. Lỗi đọc thì báo lỗi, không ghi đè lựa chọn hiện tại.
- Phạm vi: điểm danh hub mini game. Không đổi luật từng game.
- Acceptance: lưu mảng rỗng thì màn khác cùng lớp cũng về rỗng. Lỗi mạng không biến thành "chưa có điểm danh".

## GAM-02 — Đổi lớp còn danh sách và điểm danh của lớp trước

- Severity: P1
- Trạng thái: xác nhận bằng code, chưa tái hiện
- File: `src/pages/admin/MiniGames.jsx` dòng 149–198
- Bằng chứng: effect theo `selectedClass` không xóa `students` trước khi fetch lớp mới. Effect `subscribeMinigameAttendance` phụ thuộc `[selectedClass, students]`. Ngay sau khi đổi mã lớp, mảng `students` vẫn là lớp cũ, nên listener lớp mới chuẩn hóa id theo học sinh lớp cũ.
- Tái hiện đề xuất: mở game có điểm danh, chọn lớp A, rồi đổi sang lớp B ngay. Trong khoảng chờ, xem tên và người có mặt còn là lớp A hay không.
- Giải pháp: khi mã lớp đổi, xóa roster và tăng generation. Callback có generation khác thì bỏ.
- Phạm vi: hub `/admin/games`. Các game nhận `students` và `presentStudentIds` từ hub, không sửa luật chơi bên trong.
- Acceptance: sau khi đổi lớp, không còn tên lớp cũ. Snapshot điểm danh lớp B không bị lọc bằng id lớp A.

## SUB-01 — Làm mới bài nộp không hủy request cũ

- Severity: P1
- Trạng thái: xác nhận bằng code, chưa tái hiện
- File: `src/pages/admin/Submissions.jsx` dòng 66–80 và 83–108
- Bằng chứng: effect đổi lớp có `cancelled`. `loadRows` dùng cho nút Làm mới không có cờ đó và luôn `setRows`.
- Tái hiện đề xuất: bấm Làm mới ở lớp A, lập tức đổi sang lớp B, để request A về sau. Bảng có thể hiện file của A khi đang chọn B.
- Giải pháp: một số phiên cho cả effect và nút Làm mới. Kết quả sai phiên thì bỏ.
- Phạm vi: trang `/admin/submissions`.
- Acceptance: request hoàn thành sai thứ tự không đổi bảng của lớp đang chọn.

## SUB-02 — Lỗi làm mới xóa bảng đang có

- Severity: P1
- Trạng thái: xác nhận bằng code, chưa tái hiện
- File: `src/pages/admin/Submissions.jsx` dòng 75–78
- Bằng chứng: `catch` của `loadRows` gọi `setRows([])`. Effect đổi lớp cũng xóa dòng khi lỗi, nhưng đó là lần tải đầu của lớp mới. Nút Làm mới đi qua `loadRows` nên mất cả bảng cũ.
- Tái hiện đề xuất: tải được danh sách, rồi làm mới khi request lỗi. Bảng trống thay vì giữ danh sách vừa có.
- Giải pháp: lỗi của lần làm mới giữ `rows`, hiện thông báo. Lần mở lớp chưa có dữ liệu vẫn được hiện lỗi riêng.
- Phạm vi: nút Làm mới trên trang bài nộp.
- Acceptance: lỗi refresh không xóa các dòng đã hiện. Có câu báo lỗi.

## SUB-04 — Xóa nhiều file không gán lại bản mới nhất

- Severity: P1
- Trạng thái: xác nhận bằng code, chưa tái hiện
- File: `src/services/submissions.service.js` dòng 46–62; `src/lib/submissionAdmin.js` dòng 22–25
- Bằng chứng: xóa một file `isLatest` thì cập nhật file kế tiếp. Xóa mảng file chỉ `batch.delete`. Trang bài nộp mặc định lọc `isLatest`. File còn lại với `isLatest: false` biến mất khỏi bộ lọc đó.
- Tái hiện đề xuất: trên dữ liệu test, xóa một nhóm có chứa bản `isLatest` nhưng còn một file cũ hơn cùng học sinh và cùng buổi. Bật lọc mới nhất.
- Giải pháp: sau khi xóa nhóm, với mỗi cặp học sinh và mã buổi còn file, gán `isLatest` cho bản mới nhất còn lại và tắt cờ ở các bản kia.
- Phạm vi: hàm xóa admin. Không xóa file trên Drive; hành vi đó đã là "chỉ xóa bản ghi".
- Acceptance: sau khi xóa, mỗi học sinh và mỗi buổi còn file thì đúng một bản `isLatest`, là bản mới nhất còn lại.

## ANL-03 — Đọc học sinh hai lần

- Severity: P2
- Trạng thái: xác nhận bằng code, chưa đo số read
- File: `src/pages/admin/AnalyticsPage.jsx` dòng 99–104
- Bằng chứng: `fetchAdminBaseData` đã trả `students`. Ngay sau đó `listStudentsByClassCodes` đọc lại học sinh active của các lớp đưa vào thống kê.
- Tái hiện đề xuất: không chạy trên production. Khi sửa, đếm query trong test mock.
- Giải pháp: dùng học sinh từ cache admin, lọc theo mã lớp đang thống kê. Chỉ đọc thêm nếu cache không đủ scope.
- Phạm vi: lần tải của trang thống kê.
- Acceptance: một lần tải không gọi `listStudentsByClassCodes` khi cache active đã có đủ các lớp đó.

## ANL-04 — Tải báo cáo rồi không dùng

- Severity: P2
- Trạng thái: xác nhận bằng code, chưa đo số read
- File: `src/lib/analyticsData.js` dòng 14–21; `src/pages/admin/AnalyticsPage.jsx` dòng 106
- Bằng chứng: `loadAnalyticsByClass` luôn gọi `listReportsByClass` tối đa 100 bản. Trang chỉ destructure `feedbacksByClass`. Thiếu báo cáo được tính từ `lastReportedAt`, không từ mảng báo cáo.
- Tái hiện đề xuất: không cần dữ liệu thật. Khi cờ phản hồi tắt, cả hai nhánh feedback và reports đều không được UI dùng.
- Giải pháp: bỏ gọi `listReportsByClass` khỏi đường thống kê hiện tại. Chỉ đọc feedback khi flag bật.
- Phạm vi: `loadAnalyticsByClass` và trang analytics. Không đổi trang báo cáo.
- Acceptance: mở thống kê không phát query `reports` khi không có chỗ đọc kết quả.

## ANL-05 — Request thống kê cũ ghi đè

- Severity: P2
- Trạng thái: xác nhận bằng code, chưa tái hiện
- File: `src/pages/admin/AnalyticsPage.jsx` dòng 94–117
- Bằng chứng: `loadAnalytics` không có generation. Mọi lần thành công đều `setClasses`, `setStudents`, `setFeedbacksByClass`.
- Tái hiện đề xuất: bấm tải, đổi bộ lọc hoặc bấm làm mới, để request đầu về sau.
- Giải pháp: cùng kiểu epoch đã dùng cho cache admin. Kết quả sai phiên thì bỏ.
- Phạm vi: state của trang thống kê.
- Acceptance: request hoàn thành sau không ghi đè kết quả mới hơn.

## RPT-04 — Trần lịch sử báo cáo

- Severity: P2
- Trạng thái: xác nhận bằng code, chưa tái hiện
- File: `src/services/reports.service.js` dòng 84–88, 91–96, 120–124; `src/ui/components/StudentHistoryModal.jsx` dòng 120
- Bằng chứng: nghe theo lớp tối đa 200, đọc theo học sinh trong modal tối đa 50. Không có phân trang.
- Tái hiện đề xuất: chỉ trên dữ liệu test đã có nhiều hơn trần. Không tạo thêm báo cáo trên lớp thật để thử.
- Giải pháp: ghi trần này trong UI khi danh sách chạm limit. Việc nâng limit hoặc thêm index để riêng, không làm trong đợt mất dữ liệu.
- Phạm vi: báo cáo admin và modal hồ sơ.
- Acceptance: giáo viên biết danh sách có thể chưa đủ khi chạm 200 hoặc 50. Không xóa dữ liệu để "vừa" limit.

## HIS-01 — Admin không thấy khóa cũ và file Drive trong modal hồ sơ

- Severity: P2
- Trạng thái: xác nhận bằng code, chưa tái hiện
- File: `src/ui/components/StudentHistoryModal.jsx` dòng 38–69 và 113–133
- Bằng chứng: modal không đọc `pastCourses`, không gọi collection `submissions`. Lọc báo cáo theo mã lớp hiện tại nên các khóa của cùng lớp nằm chung, không có nhãn khóa. Nộp code bị tắt bởi flag.
- Tái hiện đề xuất: mở hồ sơ một học sinh test đã có `pastCourses` và file Drive. Modal chỉ hiện dự án hiện tại và timeline báo cáo.
- Giải pháp: nếu được duyệt ở đợt sau, hiện `pastCourses` chỉ đọc và bản nộp Drive theo lớp, có nhãn khóa. Không đổi schema. Không bật cờ nộp code.
- Phạm vi: modal hồ sơ. Trang báo cáo vẫn là nơi xem file Drive theo buổi.
- Acceptance: sau khi làm, một khóa đã kết thúc thấy tên dự án và liên kết đã lưu trong `pastCourses`. File Drive không bị trộn mà không ghi khóa hoặc buổi.

## SUB-03 — Query bài nộp không có cửa sổ khóa

- Severity: P2
- Trạng thái: xác nhận bằng code, chưa tái hiện
- File: `src/services/submissions.service.js` dòng 9–14
- Bằng chứng: query chỉ `where('classCode', '==', code)`, không limit, không `startedAt` / `endedAt`.
- Tái hiện đề xuất: lớp test có file của hai khóa. Mở trang bài nộp, không chọn khóa, thấy cả hai.
- Giải pháp: để đợt sau. Trang này chưa có bộ chọn khóa. Khi thêm, tái sử dụng `filterRecordsByCourse`, không viết query mới nếu chưa cần index.
- Phạm vi: trang bài nộp admin.
- Acceptance: khi có bộ chọn khóa, file ngoài cửa sổ không hiện. Chưa thêm bộ chọn trong đợt P0.

## HOT-01 — Hotfix V4.5.1

- Severity: kiểm tra hồi quy
- Trạng thái: PASS, 08/12/2026, 27/27 trên 4 file test. Chưa chạy lại toàn bộ `npm test` trong vòng audit này.
- File: `src/pages/student/StudentPortal.jsx`; `src/lib/adminDataCache.js`; `src/lib/adminPanelData.js`; `src/pages/student/StudentPortal.roster.test.js`; `src/lib/adminDataCache.test.js`
- Bằng chứng: test roster giữ tên khi vào và thoát game, không nghe lại khi đổi buổi, bỏ callback cũ khi đổi lớp, tách đang tải / trống / lỗi. Test cache chặn ghi sau invalidate, logout, force refresh, hoàn thành sai thứ tự, lỗi rồi thử lại, và tách `active` với `all`.
- Tái hiện đề xuất: không cần. Đã chạy `npx vitest run` đúng 4 file.
- Giải pháp: không sửa. Nếu một test sau này fail thì mới mở issue mới.
- Phạm vi: cổng học sinh và cache admin.
- Acceptance: các test này vẫn PASS trước khi sửa các issue P0.
