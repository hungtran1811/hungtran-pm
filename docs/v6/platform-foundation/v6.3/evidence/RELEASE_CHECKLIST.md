# Checklist phát hành

Không phát hành. Checkpoint là `V6.3_REVIEW_BLOCKED`.

- [x] Baseline `9fecf58` đã xác minh. Worktree code sạch. File untracked của owner không bị add.
- [x] Lint, test, migration, rules, build, audit chạy trên máy này và exit 0. `npm ci` không chạy.
- [ ] UI trên trình duyệt chưa có evidence. Không có lỗi data mới được tái hiện trong unit test.
- [x] Gzip preload 334.29 kB, bằng V6.2. Query ghi trong test là mock, không phải billed reads.
- [ ] Security: P0 đọc hồ sơ học sinh và vai trò Spy còn mở. Backup partial đã có test. Chưa đủ để phát hành.
- [x] Không đổi schema, rules, index, auth, lockfile, flag.
- [x] Known issues ghi hướng xử lý: chờ owner, không tự sửa rules.
- [x] Rollback: `git revert` các commit local `6a7036d`, `fc1d53f`, `9fecf58` và commit tài liệu V6.3 nếu chưa push. Revert code không xóa file Drive hay document Firestore vì các commit này không ghi production.

Deploy, merge và push chưa được duyệt. `V6_PLATFORM_FOUNDATION_READY` chỉ ghi sau khi owner nghiệm thu.
