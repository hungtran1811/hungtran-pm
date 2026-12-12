/** Truy tìm gián điệp — tạm tắt đến khi làm phần game. Code giữ lại để bật. */
export const FEATURE_SPY_GAME_ENABLED = false;

/** Nộp file code theo buổi trên cổng HS — tạm ẩn. */
export const FEATURE_CODE_UPLOAD_ENABLED = false;

/** Nộp file sản phẩm qua Google Drive (Netlify Functions + Firestore metadata). */
export const FEATURE_DRIVE_SUBMISSION_ENABLED = true;

/** Phản hồi buổi học (knowledge feedback) — tạm tắt toàn bộ UI HS + admin. */
export const FEATURE_KNOWLEDGE_FEEDBACK_ENABLED = false;

/** Báo cáo tiến độ cuối khóa (admin hub /admin/reports) — vẫn dùng. */
export const FEATURE_PROGRESS_REPORTS_ENABLED = true;

/** Tài nguyên file đầu bài giảng (Drive materials + tải về máy HS). */
export const FEATURE_LESSON_RESOURCES_ENABLED = true;

/** HTML bài giảng vượt 750 KiB đưa lên Drive, bài nhỏ vẫn Firestore. */
export const FEATURE_DRIVE_LESSON_HTML_ENABLED = true;
