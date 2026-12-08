# Exceptions · L5

Sổ ghi mọi trường hợp lệch khỏi flow chuẩn. Nguồn quy định: `governance/escalation-and-approval.md`
("Xử lý exception") và `governance/scope-charter.md` (ngoại lệ E-01). Đọc lại trong mỗi weekly review: mỗi mục
phải có hướng xử lý, rule mới hoặc lý do chấp nhận rủi ro.

## 1. Escalation của agent (`needs-human`)

| # | Ngày | Issue / PR | Trigger (mục 1–7 trong escalation-and-approval) | Đúng hay sai? | Owner xử lý thế nào | Rule mới / thay đổi |
|---|---|---|---|---|---|---|
| | | | | | | |

## 2. Owner dùng bypass ruleset (E-01)

| # | Ngày | PR | Vì sao cần bypass | Checks lúc merge |
|---|---|---|---|---|
| | | | | |

## 3. Lỗ hổng guardrail đã biết (rủi ro được chấp nhận)

| # | Ngày phát hiện | Nguồn | Lỗ hổng | Ví dụ lệnh | Lớp đang chặn | Quyết định | Xem lại khi |
|---|---|---|---|---|---|---|---|
| G-01 | 2026-12-08 | Reviewer subagent, PR #46 | Allow `Bash(pnpm --filter:*)` (trong `.claude/settings.json`, nay cũng nằm trong `--allowedTools` của `ai-agent.yml`) khớp mọi lệnh bắt đầu bằng `pnpm --filter <app>`, kể cả `exec`. Agent có thể chạy code tùy ý, gọi network, đọc biến môi trường, vượt qua deny `curl`/`wget`/`Read(.env)` và dòng "Gọi network tùy ý ❌" của permission matrix | `pnpm --filter api exec node -e "…"` | Không có lớp nào chặn lúc chạy. Hậu quả về code vẫn bị chặn bởi CI, AI Review, ruleset và Owner approve. Secret trong job: `GITHUB_TOKEN` (contents/PR/issues write, không có admin) và token OAuth | Chấp nhận tạm thời: có từ trước PR #46, agent cần `--filter` để chạy lint/test/e2e theo app | Weekly review #1 (14/12): cân nhắc thay `Bash(pnpm --filter:*)` bằng các lệnh cụ thể (`pnpm --filter api test:*`, `lint`, `typecheck`, `test:e2e`, `db:*`), hoặc thêm deny `Bash(pnpm --filter * exec:*)` (Owner sửa `settings.json` + workflow) |
| G-02 | 2026-12-08 | Reviewer subagent, PR #46 | Allow `Bash(git push -u origin:*)` khớp cả `git push -u origin master`; deny `Bash(git push origin master:*)` không có `-u` nên không bắt được. Tương tự `git push origin HEAD:master` | `git push -u origin master` | Ruleset trên `master` (bắt buộc PR, cấm push trực tiếp; agent không có role Admin nên không bypass được) | Chấp nhận: lớp server đã chặn chắc chắn | Weekly review #1: thêm deny `Bash(git push -u origin master:*)` và `Bash(git push origin HEAD:master:*)` vào `settings.json` (Owner) |
