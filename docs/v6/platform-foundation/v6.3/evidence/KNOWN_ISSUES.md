# Việc còn lại

## Chặn phát hành

1. Khách chưa đăng nhập list được học sinh active của lớp đang mở, và `get` được document active. Field hồ sơ đi cùng document. Bằng chứng: `student-flows.test.js` và `firestore.rules` match `/students`.
2. Người có mặt trong phiên Spy `get` được participant, nơi có `isSpy` sau khi ván bắt đầu. Bằng chứng: `spy-flows.test.js` và `spy.service.js`.

Cả hai cần owner duyệt rules hoặc chấp nhận ngoại lệ bằng văn bản. Không vá bằng cách giấu UI.

## Chưa kiểm trên trình duyệt

Desktop, mobile, sáng/tối, gõ mã lớp, reload, nhiều tab, upload, 4 game local, lobby Spy, copy báo cáo, form lớp và học sinh. Lý do: app local dùng Firebase thật, phiên này không được tạo tải hay đọc production.

Lighthouse không chạy.

`npm ci` không chạy lại. Lockfile không đổi.

## Không phải lỗi mới

Showdown, nộp code, phản hồi buổi học vẫn tắt. `switchClassCourse` không được UI gọi. Không có Up Level hay Course Run.

V6.2 chưa được owner nghiệm thu. Các dòng PARTIAL và NOT RUN của V6.1 giữ nguyên nếu không có thao tác mới.
