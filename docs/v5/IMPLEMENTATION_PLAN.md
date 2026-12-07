# V5 — Kế hoạch sửa sau khi được duyệt

Baseline audit: `0374d21`. V5.0 không sửa source.

Chỉ làm một nhóm sau khi owner duyệt nhóm đó. Không redesign, không bật flag, không đổi luật mini game, không đổi cách học sinh vào lớp, không migration, không sửa rules hay env, không xóa dữ liệu production, không push trước khi duyệt.

Hộp thoại xác nhận dùng `ConfirmDialog` đã có. Không cần HTML reference nếu không thêm màn hình hay đổi layout.

## Đợt 1 — mất bài giảng

Issue: LSN-02, LSN-01, LSN-03.

Việc làm:

- Gắn lần lưu với id chương trình đã tải xong, không phải id vừa được chọn.
- Không cho đổi chương trình khi đang tải hoặc khi `dirty`, trừ khi giáo viên xác nhận bỏ bản sửa.
- Sau lỗi lưu, không báo thành công và tải lại đúng chương trình đang mở.

Kiểm tra: test đơn vị cho thứ tự đổi chương trình và bấm lưu. Không lưu chương trình thật.

## Đợt 2 — xóa báo cáo đúng khóa

Issue: RPT-01, RPT-02, RPT-03.

Việc làm:

- Mọi đường xóa trên trang báo cáo chỉ lấy bản ghi trong `scopedReports`.
- Khôi phục `latestReportId` và tiến độ chỉ từ báo cáo cùng cửa sổ khóa.
- Nếu không còn bản trong cửa sổ đã tải, không lấy báo cáo khóa khác và không giữ im lặng phần trăm của bản vừa xóa.

RPT-04 chỉ ghi chú trần 200 dòng trong UI nếu đụng tới chỗ đó. Không nâng limit.

Kiểm tra: test `nextLatestReport` với hai khóa và mã buổi trùng. Không xóa báo cáo lớp thật.

## Đợt 3 — điểm danh mini game

Issue: GAM-01, GAM-02.

Việc làm:

- Phân biệt chưa có document, mảng rỗng, và lỗi.
- Khi đổi lớp, xóa roster ngay và bỏ snapshot sai generation.

Không sửa luật quay tên, đoán số, lật bài, hộp bí ẩn, Spy.

Kiểm tra: test thuần cho hàm phân loại điểm danh và một test component đổi lớp nếu mock service đủ nhẹ. Không ghi `minigameAttendance` của lớp thật.

## Đợt 4 — thống kê đúng trạng thái

Issue: ANL-01, ANL-02.

Việc làm:

- Đếm theo `STATUSES`.
- Badge cần hỗ trợ chỉ theo trạng thái, bỏ qua `Chưa có khó khăn gì`.

Không đổi form học sinh trong đợt này.

Kiểm tra: unit test `studentStatusDistribution` và `classStatusBadge` với câu khó khăn mặc định.

## Đợt 5 — bài nộp Drive

Issue: SUB-01, SUB-02, SUB-04.

Việc làm:

- Một số phiên cho lần tải và nút Làm mới.
- Lỗi làm mới giữ dòng cũ.
- Xóa nhiều file thì gán lại đúng một `isLatest` cho bản còn lại.

Kiểm tra: test service với batch giả. Không xóa file Drive thật.

## Để sau

ANL-03, ANL-04, ANL-05, HIS-01, RPT-04, SUB-03.

Làm khi owner muốn đợt hiệu năng hoặc muốn xem khóa cũ trong modal. HIS-01 nếu cần thêm khối trên modal thì mô tả trước, không tự vẽ layout mới.

## Không làm

- Bật Coding Showdown, nộp code, phản hồi buổi học.
- Thêm PIN, OTP, tài khoản học sinh.
- Sửa `firestore.rules`, index, schema, env.
- Chạy lại hotfix V4.5.1 trừ khi test HOT-01 fail.
