# Diff V0.2

Baseline development `7695b036a1455a9f0cd887ea88f64340aed08236`.

Đã thêm DTO, `class-context`, `student-workspace`, `student-action`. Cổng học sinh không còn `subscribeClass`, `subscribeActiveStudentsByClass`, `subscribeStudent`. Báo cáo, đề xuất, link và bài đã mở đi qua function. List lịch sử file của khách trả 403.

Rules candidate: `classes`, `students`, `reports` chỉ admin đọc và ghi. Bài giảng public giữ nguyên. Spy và Showdown rules giữ nguyên.

Không thêm index. Không migration. Không Up Level.
