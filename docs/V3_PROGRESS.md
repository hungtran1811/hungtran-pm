# Hướng hiện tại

Cập nhật 05/12/2026. PIN, Up Level và kho bài giảng bất biến đã được gỡ khỏi code. Dữ liệu Firestore cũ (`studentCredentials`, `studentSessions`, `classEnrollments`, `classProgressions`, `classLessonArchives`) không bị xoá, nhưng ứng dụng không còn đọc các collection đó.

## Đang dùng

- Học sinh vào lớp bằng mã lớp và chọn tên. Không có PIN.
- Giáo viên bấm **Thêm khóa đã học** trên thẻ lớp. Lớp giữ nguyên mã, học sinh và chương trình hiện tại. Khóa cũ được thêm vào `classes.courseHistory` với chương trình và số buổi đã dạy.
- Tab **Bài học** mở thẳng buổi hiện tại. Trang chủ học sinh liệt kê **Khóa đã học**. Bấm một khóa thì xem các buổi đã dạy của chương trình đó, ở chế độ chỉ xem, lấy bài từ giáo án đang dùng.
- Báo cáo và bài nộp mặc định thuộc khóa đang học. Trang Báo cáo chọn được khóa cũ.
- Form sửa lớp vẫn đổi được chương trình hiện tại. Thêm khóa đã học không đổi chương trình đó.

## Chống spam

- Rules: liệt kê học sinh phải là học sinh đang học của một lớp đang mở. Tạo báo cáo phải đi cùng cập nhật hồ sơ học sinh và cách lần trước ít nhất 20 giây.
- App Check dùng reCAPTCHA Enterprise khi có `VITE_APPCHECK_SITE_KEY`. Máy local dùng `VITE_APPCHECK_DEBUG_TOKEN` trong `.env.local`. Function đọc `APP_CHECK_MODE`: `off`, `monitor` hoặc `enforce`. Mặc định `off`.

## Việc bạn làm trên Console trước khi bật chặn

1. Deploy rules: `npx firebase deploy --only firestore:rules`
2. Tạo key reCAPTCHA Enterprise cho hungtranpm.com và đăng ký web app trong Firebase App Check.
3. Trên Netlify đặt `VITE_APPCHECK_SITE_KEY`, `FIREBASE_PROJECT_NUMBER`, `APP_CHECK_MODE=monitor`.
4. Theo dõi vài ngày, rồi bật enforce cho Firestore và đổi `APP_CHECK_MODE=enforce`.
5. Đặt cảnh báo ngân sách Google Cloud và mức dùng Netlify.

## Giới hạn

- Bài khóa cũ không phải bản chụp. Sửa hoặc tắt giáo án thì học sinh thấy bản mới, hoặc không mở được nếu chương trình bị tắt.
- Gỡ một khóa đã học chỉ xóa mục trong `courseHistory`. Không có hoàn tác sau khi gỡ.
- Học sinh vẫn có thể chọn nhầm tên bạn, giống lớp không PIN trước đây.
- Dashboard và Analytics vẫn gộp các khóa của cùng một lớp.
