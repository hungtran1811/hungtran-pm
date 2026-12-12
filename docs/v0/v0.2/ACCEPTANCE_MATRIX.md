# Acceptance V0.2

| ID | Trạng thái | Evidence |
|---|---|---|
| G01 | PASS | Nhánh từ `7695b03`. Rules Showdown/Spy không bị xóa |
| UX01 | NOT RUN | Chưa có trình duyệt fixture tách production |
| UX02 | PARTIAL | `StudentPortal.roster.test.js` tải DTO, lỗi roster, callback cũ. Chưa inactive trên UI |
| UX03 | NOT RUN | Chưa reload, mobile, sáng tối |
| UX04 | PARTIAL | Resume local vẫn trong LessonsView. Chưa đo bài cũ trên UI |
| UX05 | PARTIAL | Cờ `canSubmitProposal` có trong DTO test. Chưa bấm duyệt giáo viên |
| UX06 | PARTIAL | `buildProgressReportWrite` và `applyLinkPatch`. Chưa hai tab thật |
| UX07 | PARTIAL | `drive-list-my-submissions` trả 403. Chưa mock upload hết vòng |
| UX08 | PASS | Không thêm màn đăng nhập trong source |
| SEC01 | PASS | `student-flows.test.js` khách get/list students, classes, reports thất bại. Admin get thành công |
| SEC02 | PASS | `studentPortalDto.test.js` allowlist lớp và roster. Rules chặn đọc lớp thẳng |
| SEC03 | PASS | Workspace test không có link, ghi chú, pastCourses |
| SEC04 | PARTIAL | Lớp đóng bị `buildProgressReportWrite` từ chối. Chưa đủ ma trận id sai |
| SEC05 | PASS | Rules từ chối proposal, báo cáo và link từ client công khai. Admin còn quyền |
| SEC06 | PARTIAL | Replay cùng nội dung trả `replay`. Chưa chạy hai tab |
| SEC07 | PARTIAL | List khách trả 403. Chưa tiêm token hết hạn |
| SEC08 | PARTIAL | Rủi ro mạo danh cùng lớp còn. Không ghi PASS cho chống mạo danh |
| SEC09 | PASS | `appCheckMode` vẫn mặc định off. Không đổi mode |
| ADM01 | NOT RUN | Chưa đăng nhập admin trên trình duyệt |
| GAME01 | PASS | Cờ Spy false. Showdown không còn route. Bốn game trong `adminGames.test.js` |
| PERF01 | PASS | Tổng gzip preload 332.01 kB so với 334.29 kB của baseline V6.3. Không tăng quá 5% |
| PERF02 | NOT RUN | Chưa đo trình duyệt. Không có số billed reads |
| REL01 | PASS | Kế hoạch trong `ROLLOUT_ROLLBACK.md`. Không restore production |
| HOLD01 | PASS | Không Up Level, Course Run, Enrollment, schema, index |
| CI01 | PARTIAL | Unit 397, migration 40, rules 56 trên cổng 8095 vì 8085 bị chiếm, lint 0 lỗi / 727 cảnh báo, build và audit exit 0. `npm ci` không chạy lại trên candidate này |

Critical UX và ADM01 là NOT RUN nên checkpoint là `V0_2_BLOCKED`.
