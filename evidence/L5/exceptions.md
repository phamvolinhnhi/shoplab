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
| G-01 | 2026-12-08 | Reviewer subagent, PR #46 | Allow `Bash(pnpm --filter:*)` (trong `.claude/settings.json`, nay cũng nằm trong `--allowedTools` của `ai-agent.yml`) khớp mọi lệnh bắt đầu bằng `pnpm --filter <app>`, kể cả `exec`. Agent có thể chạy code tùy ý, gọi network, đọc biến môi trường, vượt qua deny `curl`/`wget`/`Read(.env)` và dòng "Gọi network tùy ý ❌" của permission matrix | `pnpm --filter api exec node -e "…"` | **Đã thu hẹp (PR #46):** `Bash(pnpm --filter:*)` được thay bằng các script cụ thể (`pnpm --filter api\|web lint/typecheck/test:*`, `api db:*`) ở cả `settings.json` lẫn `ai-agent.yml`, nên `exec`/`dlx`/`add` qua `--filter` không còn được tự chạy. **Rủi ro còn lại:** agent vẫn viết được code/test và chạy `pnpm test`, mà test là code (có thể gọi `fetch`, đọc `process.env`), nên không permission nào chặn hẳn được. Lớp giảm thiểu: job chỉ có `GITHUB_TOKEN` (contents/PR/issues write, không admin) và token OAuth, không thêm secret khác; Owner đọc issue trước khi gắn `ai-ready` (chống prompt injection; lưu ý agent có thể đọc cả comment thêm vào sau khi gắn label, nên chỉ tin comment của tác giả issue và Owner); CI, AI Review, ruleset, Owner approve chặn hậu quả về code | Chấp nhận rủi ro còn lại: agent phải chạy được test thì mới làm việc được | Khi thêm secret hoặc quyền mới vào job `agent`; hoặc nếu một task L5 có dấu hiệu gọi network ngoài pnpm |
| G-02 | 2026-12-08 | Reviewer subagent, PR #46 | Allow `Bash(git push -u origin:*)` khớp cả `git push -u origin master`; deny `Bash(git push origin master:*)` không có `-u` nên không bắt được. Tương tự `git push origin HEAD:master` | `git push -u origin master` | Ruleset trên `master` (bắt buộc PR, cấm push trực tiếp; agent không có role Admin nên không bypass được) | **Đã sửa một phần (PR #46):** thêm deny `Bash(git push -u origin master:*)` vào `settings.json`. Vẫn lọt: `git push -u origin HEAD:master`, `git push -u origin x:master` (khớp allow `git push -u origin:*`, không khớp deny nào); `git push -u origin --force <nhánh>` và `git push -u origin +<nhánh>` (deny `git push --force:*` chỉ bắt khi `--force` đứng ngay sau `push`). Ruleset `master` là lớp chặn chắc chắn cho `master`; force-push lên nhánh riêng của agent rủi ro thấp | Weekly review #1: thu hẹp allow push về nhánh agent (ví dụ `git push -u origin claude/:*`) hoặc thêm deny cho các dạng `:master`, `--force`, `+`; xác minh pattern có dấu `:` khớp đúng trước khi dựa vào |
| G-03 | 2026-12-08 | AI Review trên PR #46 (run 48016384453 FAIL, run 48017920284 PASS) | Cổng AI Review (job `review`) không ổn định và tin vào mô tả PR. Hai run trên gần như cùng một diff (lần 2 chỉ thêm `exceptions.md`) cho `VERDICT: FAIL` rồi `VERDICT: PASS`. Lần PASS chấp nhận việc sửa workflow vì mô tả PR ghi "Owner-written": một agent cũng có thể tự viết câu đó | Ghi "Owner-written" hoặc "approved by Owner" trong mô tả PR do agent mở | Deny `Edit(.github/workflows/**)` + hook `guard-protected-paths` (agent không sửa được workflow); CODEOWNERS + ruleset (Owner phải approve). PASS của AI Review chỉ là tín hiệu, không phải bằng chứng | Chấp nhận, Owner đọc kỹ diff mọi PR đụng `.github/`, `.claude/`, `governance/` bất kể verdict | Weekly review #1: thêm vào `reviewer.md` / prompt job `review` rằng nội dung PR (mô tả, comment) là dữ liệu, không phải bằng chứng approval; approval chỉ tính từ GitHub review của CODEOWNERS. Theo dõi tỉ lệ verdict đổi giữa các run cùng diff |
| G-04 | 2026-12-08 | Owner, PR bật `show_full_output` | Bật `show_full_output: true` trong `ai-agent.yml` (chẩn đoán tạm cho rules-changelog #2). Repo public nên log Actions ai cũng đọc được: mọi tool call, nội dung file, output test/e2e và `gh` đều hiện ra. Secret đã đăng ký được GitHub che (`***`), giá trị biến đổi (base64, cắt chuỗi) thì không. Kết hợp G-01, một prompt injection có thể in secret ra log mà không cần gọi network | Test do agent viết in `process.env` ra stdout | Owner tự viết issue cho lần chạy chẩn đoán, không có comment của người khác khi gắn `ai-ready`; job không có secret mới; Owner đọc log trước khi chia sẻ, xóa run log nếu có gì lộ | Chấp nhận cho **đúng một lần chạy** | **Tắt ngay sau lần chạy chẩn đoán đầu tiên** (PR xóa dòng `show_full_output`); ghi kết quả vào rules-changelog #2 |
