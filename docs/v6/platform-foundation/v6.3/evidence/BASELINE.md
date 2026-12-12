# V6.3 baseline

Ngày 12/12/2026. Không dùng `515639a` làm baseline vì đã có commit mới hơn.

| Mốc | SHA | Ý nghĩa |
|---|---|---|
| Main trên origin | `515639ae48b41d7d2ef6c40b966a6273728ac298` | V6.0B đã push. Không phải baseline V6.3 |
| V6.1 | `6a7036d110a5b903868e2f40fddfa668cf6e65b3` | Owner đã nghiệm thu. NOT RUN của V6.1 không được đổi thành PASS |
| V6.2 code | `fc1d53f5951479568c1c24a46b04b6260fa82b8d` | Chưa được owner nghiệm thu |
| V6.2 biên bản | `9fecf5865ce4bb81ed134d9c62d776ed6bf19ffa` | HEAD lúc bắt đầu V6.3. Worktree code sạch |

`main` hơn `origin/main` 3 commit. File untracked `.agents/`, `.cursor/`, `.vscode/`, `AGENTS.md`, `deno.lock`, `skills-lock.json` không được add.

## Môi trường

- OS Windows, Node v24.14.0, npm 11.9.0, Java 21.0.10
- Lockfile SHA256 `943BC43DA781245E7B4FC13C4FF3868CBC2D24620897B2608FEF92F8795DFD75`
- `npm ci` không chạy lại. Dùng `node_modules` hiện có, lockfile không đổi
- Firestore emulator cổng 8085, project demo của emulator, không đụng production
- Không mở trình duyệt vì app local nối Firebase thật

## Lệnh trên `9fecf58`

| Lệnh | Kết quả |
|---|---|
| npm run lint | exit 0, 0 lỗi, 839 cảnh báo |
| npm test | exit 0, 72 file, 398 test |
| npm run test:migration | exit 0, 40/40, dry-run |
| npm run test:rules | exit 0, 56/56, cổng 8085 |
| npm run build | exit 0, 409 module |
| npm run audit:security:gate | exit 0, 6 moderate |
| git diff --check | exit 0, chỉ cảnh báo CRLF của privacy.html, file không đổi nội dung |

AbortError happy-dom khi teardown CSS là nhiễu cũ, test vẫn pass.

`git diff 515639a..HEAD` rỗng với `firestore.rules`, `firestore.indexes.json`, `package.json`, `package-lock.json`, `src/config/features.js`, `src/App.jsx`, `src/lib/lessonHtml.js`.

V6.3 không sửa source ứng dụng. Không có regression unit nào tái hiện để vá.
