# V0.1 baseline

Ngày 12/12/2026. Không đổi source, rules, schema, index, workflow hay production.

| Mục | Giá trị |
|---|---|
| HEAD | `cc4dde30e594da64ccdefc4740aa7795e7df759c` |
| Nhánh | `main`, khớp `origin/main` |
| Worktree source | sạch. Untracked: `.agents/`, `.cursor/`, `.vscode/`, `AGENTS.md`, `deno.lock`, `skills-lock.json`. Không đụng. |
| Node | v24.14.0. Engines `>=22.12 <25` |
| Lockfile SHA256 | `943BC43DA781245E7B4FC13C4FF3868CBC2D24620897B2608FEF92F8795DFD75` |
| `npm ci` | exit 0, 948 gói. Lệnh cài báo 36 lỗ hổng gồm dev. Không chạy `npm audit fix` |
| Gate `npm run audit:security:gate` | exit 0, 6 moderate (glob, minimatch, uuid) |

V6.1 đã được owner nghiệm thu. V6.2 chưa nghiệm thu. V6.3 là `V6.3_REVIEW_BLOCKED`. HEAD trên GitHub không có nghĩa sản phẩm đã được chấp nhận phát hành.

## Lệnh trên SHA này

| Lệnh | Kết quả |
|---|---|
| `npm run lint` | exit 0, 0 lỗi, 839 cảnh báo |
| `npm test` | exit 0, 72 file, 398 test |
| `npm run test:migration` | exit 0, 40/40, dry-run thư viện, không migrate production |
| `npm run test:rules` | exit 0, 2 file, 56 test, emulator Firestore cổng 8085 |
| `npm run build` | exit 0, 409 module. Chunk `index` gzip 50.09 kB. Tổng JS preload đã đo ở V6.3 là 334.29 kB, build này ra cùng tên `index-le2ZAc7A.js` |
| `git diff --check` | exit 0. Chỉ cảnh báo CRLF của `public/privacy.html`, nội dung không đổi |

AbortError happy-dom lúc teardown CSS là nhiễu cũ. Test vẫn pass.

56 test rules **pass vì chúng mã hóa quyền hiện tại**, gồm list học sinh active của lớp đang mở khi chưa đăng nhập. Pass không có nghĩa quyền đã an toàn.

Không mở trình duyệt. Không đọc hay ghi dữ liệu lớp thật.
