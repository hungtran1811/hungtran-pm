# V6 — Quyết định trong V6.0

## Cửa sổ khóa dùng [start, end)

Bản ghi đúng thời điểm kết thúc thuộc khóa sau, không thuộc khóa trước. Lý do: tránh một báo cáo bị tính hai lần. Lớp chỉ có một khóa và không có `courseHistory` vẫn lấy toàn bộ bản ghi của lớp, vì không có mốc để cắt.

## Không thêm courseRunId

Index mảng `courseHistory` vẫn là cách chọn khóa trên UI. Khi index sai hoặc thiếu ngày, scope là `unknown` và không được xóa. Field mới và migration chờ duyệt.

## Không xóa file HTML cũ trước commit

File mới có thể còn trên Drive nếu commit thất bại. Không xóa file mới trong trường hợp đó, vì chưa chắc nó đã được tham chiếu. File cũ chỉ xóa sau khi đọc lại document và thấy pointer không còn trỏ tới nó.

## Không reset tiến độ về 0 khi không thấy báo cáo cũ hơn

Chưa có quy tắc nào nói tiến độ do giáo viên nhập khác tiến độ do báo cáo. V6.0 không ghi đè bằng 0 và không lấy khóa khác. Nếu server đã có `latestReportId` mới, giữ nguyên snapshot đó.

## HTML V6 chưa đưa vào app

Tab hồ sơ, nút xuất, nhãn card bài giảng và manifest backup chưa làm. Không copy mock từ HTML.
