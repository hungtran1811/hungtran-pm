# V6 baseline

HEAD khi bắt đầu: `6418b51ed6732d6f4e86033b5322c24a8f4a5405` trên `main`, khớp baseline spec. Không có sửa source chưa commit lúc đối chiếu.

V5 đã có trên commit này: lưu bài chỉ vào chương trình đã tải, hỏi khi bỏ sửa chưa lưu, xóa báo cáo theo danh sách đã lọc khóa, điểm danh rỗng khác với chưa có dữ liệu, thống kê đếm `STATUSES`.

V6.0 phát hiện thêm, đã đọc trên HEAD trước khi sửa:

- `prepareLessonForSave` xóa file HTML Drive trước `batch.commit()`. Hàm Netlify `drive-complete-lesson-html` cũng xóa `previousFileId` trước khi Firestore xác nhận pointer mới.
- Lưu bài lỗi thì trang tải lại chương trình và tắt cờ sửa, nên bản đang sửa trên màn hình mất.
- `filterRecordsByCourse` trả về mọi bản ghi khi thiếu mốc khóa hoặc index lịch sử không hợp lệ.
- Cửa sổ khóa cũ tính cả đúng thời điểm kết thúc, nên một bản ghi có thể thuộc cả hai khóa.
- Xác nhận xóa đọc lại danh sách đang lọc, không giữ id lúc mở hộp thoại.
- Xóa file chỉ bật `isLatest` cho một file còn lại, không phải mọi file của attempt mới nhất.

Chưa đo lại gzip trong vòng này. Số 332.95 kB gzip là số V4.5.1 đã ghi, không dùng làm kết quả V6.
