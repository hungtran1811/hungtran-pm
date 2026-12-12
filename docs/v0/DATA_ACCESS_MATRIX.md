# Ma trận truy cập và ảnh hưởng UX

Đề xuất, chưa được owner duyệt. Không đổi rules trong V0.1.

Ba cột người dùng:

- Khách: chưa chọn tên.
- Tên đã chọn: chưa xác minh, chỉ là lựa chọn trên máy.
- Admin: Firebase Auth giáo viên.

## Dữ liệu

| Dữ liệu | Hôm nay | Đề xuất phương án A | Ảnh hưởng nếu siết |
|---|---|---|---|
| Tìm lớp, tên lớp, trạng thái, buổi hiện tại, chương trình đang học | Khách đọc document lớp nếu không ẩn | Giữ hành vi lớp active, completed, archived. Bỏ `driveFolderId`, `studentAccessCode` khỏi response công khai | Vào lớp và học bài không thêm bước |
| Danh sách tên | Listener full document học sinh | DTO `id`, `fullName` qua `class-roster` đã có | Chọn tên giữ nguyên. Mất cập nhật realtime nếu không còn listener; có nút thử lại |
| Bài giảng buổi hiện tại và bài cũ của chương trình | Đọc chương trình active như hiện tại | Giữ. Không đưa lịch sử riêng của từng em vào bài giảng | Không đổi cách học |
| Hồ sơ đầy đủ, `pastCourses`, ghi chú duyệt | Mọi khách đọc được nếu document active | Chỉ admin | Học sinh không còn thấy ghi chú từ chối tên dự án (`ProjectNameSetup.jsx`) trừ khi owner giữ field này ở workspace hiện tại |
| Resume bài | `lastOpenedLessonId` trên document học sinh, đồng thời có thể có hint local | Mặc định hint local theo lớp và tên đã chọn. Không đổi resume server nếu làm mất resume máy khác, trừ khi owner đồng ý | Cùng máy vẫn mở lại bài. Máy khác có thể không còn tiến độ mở bài |
| Trạng thái dự án hiện tại | Đọc từ document học sinh: tên, phần trăm, giai đoạn | Chỉ field owner liệt kê là được hiện. Mặc định không trả link và ghi chú | Form báo cáo có thể mất phần điền sẵn link |
| Gửi đề xuất, báo cáo, link | Ghi thẳng Firestore, batch báo cáo và snapshot | Giữ một lần ghi nguyên tử. Vẫn là ghi chưa xác minh danh tính | Không thêm bước bấm. Vẫn có thể ghi dưới tên bạn cùng lớp |
| Lịch sử báo cáo và link cũ | `listReportsByStudent` rồi hiện `ProgressReportHistory.jsx` | Admin. Học sinh giữ biên lai local của lần vừa gửi nếu owner muốn | Mất màn xem lại báo cáo cũ trên máy khác. Lần vừa gửi trên máy này vẫn xem được nếu lưu local |
| Upload Drive | Function kiểm tra tên và id. List trả tên file, không trả id file Drive | Giữ upload. Lịch sử tên file mặc định không trả qua id đoán được. Biên lai local cho file vừa nộp | Nộp bài không thêm bước. Danh sách file các lần trước có thể mất trên UI học sinh |
| Sảnh Spy, điểm, thứ tự nói | Session đọc được nếu lớp mở | Giữ trạng thái công khai | Không đổi vào lớp |
| Vai và từ | Nằm trên participant, người có mặt `get` được | Tách khỏi document công khai. Chỉ trả khi có thẩm quyền ván do giáo viên cấp, không phải chỉ vì chọn tên | Vào học không đổi. Vào Spy có thể cần giáo viên mở ván trên máy đó, hoặc tạm dừng phần bí mật nếu owner không muốn thêm thao tác |
| Cài đặt, backup | Admin | Giữ admin | Không đổi |

## Rủi ro còn lại cần nói thẳng

Siết đọc chéo lớp và đọc document đầy đủ **không** biến lựa chọn tên thành danh tính. Bạn cùng lớp vẫn có thể gửi báo cáo hoặc file dưới tên người khác nếu biết tên trên roster. Đó là rủi ro phương án A, ghi trong quyết định, không gọi là đã hết.

Từ chối thì làm được mà không cần danh tính: lớp đóng, học sinh inactive, sai lớp, sai buổi, field lạ, phase không hợp lệ.

## Field UI đang phụ thuộc dữ liệu đề xuất để riêng

| Màn | Field đang đọc | Nếu phương án A và owner không giữ field |
|---|---|---|
| `StudentPicker` | `fullName` | Không đổi |
| `ProgressReportView` | link dự án, tiến độ hiện tại | Mất điền sẵn. Vẫn gửi được form trống hoặc bản nháp local |
| `ProgressReportHistory` | nội dung báo cáo và link | Mất xem lại từ server |
| `ProjectProductLinks`, `ProjectExtrasPanel`, `FinalProjectStudentView` | link đã lưu | Mất hiện link đã lưu trên server |
| `ProjectNameSetup` | `projectNameReviewNote` | Mất câu giáo viên từ chối |
| `DriveSubmitPage` | tên file từ `listMyDriveSubmissions` | Mất danh sách lần nộp trước. Lần vừa nộp giữ local |
| Spy student view | `isSpy`, `assignedWord` | Không còn đọc từ participant công khai |
