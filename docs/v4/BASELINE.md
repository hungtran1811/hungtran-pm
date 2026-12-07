# V4.0 Baseline

**Checkpoint:** `V4.0_READY_FOR_REVIEW`  
**Ngày đo:** 07/12/2026  
**HEAD:** `cc283bc6471753409f01c1ab8c178b42dbc70f3b`  
**Nhánh:** `main`, khớp `origin/main` trước khi thêm `docs/v4/`  
**Không sửa** source production, schema, rules, auth, env.

## Môi trường

| Mục | Giá trị |
|---|---|
| Node local | v24.14.0. `package.json` engines `>=22.12.0 <25`. CI workflow dùng Node 22. |
| Java | 21.0.10 |
| Vite | 8.1.0 |
| React / React Router | 19 / 7.18.7 |
| Tailwind | 4 |
| Firebase client / admin | 12.15.0 / 14.5.0 |
| DOMPurify | 3.5.1 |
| `npm ci` | NOT RUN. `node_modules` đã có từ lockfile của HEAD. Không cài package mới. |

Working tree trước tài liệu này chỉ có file chưa theo dõi: `.agents/`, `.cursor/`, `.vscode/`, `AGENTS.md`, `deno.lock`, `skills-lock.json`. Không có sửa production chưa commit.

## Reference

Ba file nằm ở `docs/v4/reference/`. SHA-256 của `hungtranPM_Design_Refinement.html` là `d201bd2cbb5e1115a0a8fe36da3c70d76ad96ca81e2e1b139ae96794a64d5576`, khớp spec.

## Quality gates

| Lệnh | Kết quả |
|---|---|
| `npm run lint` | PASS. Exit 0. 0 errors, 834 warnings. Script có `--max-warnings 9999`. |
| `npm test` | PASS. 57 files, 340 tests. Log happy-dom abort khi teardown là nhiễu có sẵn, không làm fail. |
| `npm run test:migration` | PASS. 40/40. Dry-run, không ghi Firestore. |
| `npm run test:rules` | FAIL môi trường. Firestore emulator không mở được cổng 8085. Process giữ cổng là PID 4 (System). Không đổi `firebase.json`, không tắt process hệ thống. |
| Rules, cổng tạm 8095 | PASS. 2 files, 56 tests. Config tạm ngoài repo, rules vẫn là file hiện tại. Emulator đã tắt. |
| `npm run build:analyze` | PASS. Vite 8.1.0, 399 modules, khoảng 593 ms. Báo cáo `dist/bundle-stats.html`. |
| `npm run audit:security:gate` | PASS. Exit 0. Còn 6 moderate (`glob`, `minimatch`, `uuid`). Không chạy `npm audit fix`. |
| Lighthouse | NOT RUN. Không có Lighthouse trong lockfile. Không cài thêm. |
| Firestore read count | NOT RUN. Không đọc/ghi production và không có fixture lớp đại diện trên emulator. Hình dạng request ghi ở `PERFORMANCE_RESULTS.md` là phân tích tĩnh. |

## Bundle initial

`dist/index.html` preload và entry import tĩnh các file sau. Số lấy từ log `vite build --mode analyze`.

| Chunk | Raw kB | Gzip kB |
|---|---:|---:|
| `index-XV0GIbMu.js` | 143.86 | 43.91 |
| `editor-BSPpQaJQ.js` | 474.77 | 158.36 |
| `vendor-C6L4PYRU.js` | 226.18 | 72.49 |
| `firebase-firestore-sJQPtOzF.js` | 455.04 | 133.96 |
| `firebase-auth-KQ_-AStZ.js` | 114.52 | 34.16 |
| `firebase-core-3npLiZ47.js` | 8.80 | 3.37 |
| `models-CLhTVk5T.js` | 42.35 | 13.81 |
| `purify.es-DS92TSMF.js` | 30.53 | 12.16 |
| Phần preload còn lại (runtime, service, icon, Button, Toast) | 27.33 | 11.96 |
| **JS initial** | **1523.38** | **484.18** |
| `index-3uQWZsVj.css` | 181.55 | 27.74 |

`src/index.css` nguồn: 34.402 byte, 1.479 dòng.

Chunk route không nằm trong preload entry, ví dụ: Dashboard 14.22/4.45, Classes 18.26/5.73, LessonsView 26.29/7.85, SpyStudentView 36.94/10.34. Đơn vị kB raw/gzip.

## Ảnh trước khi sửa

Chỉ lưu màn không có dữ liệu lớp:

- `docs/v4/screenshots/v4-home-desktop-light.png`
- `docs/v4/screenshots/v4-home-desktop-dark.png`
- `docs/v4/screenshots/v4-home-mobile-dark.png`

Điều kiện: `http://localhost:5173/`, `window.innerWidth` 1440 rồi 390, theme đổi bằng nút trên trang. Ảnh mobile do công cụ chụp còn vùng nền bên phải; phần form nằm trong bề rộng 390.

Tổng quan, Lớp học và trang chủ học sinh: NOT RUN trong bộ ảnh checkpoint. Trình duyệt local đang có phiên quản trị, mở `/admin/login` rơi vào Tổng quan với mã lớp thật. Ảnh đó không được lưu và không được mô tả chi tiết.
