# Hợp đồng API V0.2

Tất cả là POST JSON. App Check giữ mode hiện tại. Không có tài khoản học sinh.

| Endpoint | Input | Output thành công |
|---|---|---|
| `class-context` | `classCode` | `{ class }` đúng key trong `publicClassDtoKeys` |
| `class-roster` | `classCode` | `{ classCode, students: [{ id, fullName }] }` |
| `student-workspace` | `classCode`, `studentId` | `{ student }` đúng `WORKSPACE_KEYS` |
| `student-action` | `action`, `classCode`, `studentId`, `studentName`, và `form` | Biên lai không có id Drive |
| `drive-list-my-submissions` | bất kỳ | 403 |

`student-action` nhận `submit-proposal`, `submit-report`, `update-links`, `record-lesson`.

`submit-report` cần `operationId` khớp `[A-Za-z0-9_-]{8,80}`.

Caller học sinh: `useStudentClassRoster`, `submitProjectName`, `submitProjectLinks`, `submitProgressReport`, `recordLessonOpened`. Admin vẫn đọc Firestore trực tiếp.
