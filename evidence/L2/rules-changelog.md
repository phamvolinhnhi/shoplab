# Rules changelog · "agent sai → rule mới"

Evidence L2 (và tiếp tục dùng cho weekly review ở L5): mỗi lần agent làm sai, **đừng chỉ sửa code**.
Tìm vì sao agent sai và sửa *hệ thống* để lần sau nó không sai nữa. Cần **≥3 mục thật**.

## Chọn mức sửa (từ mềm đến cứng)

| Mức | Sửa ở đâu | Dùng khi |
|---|---|---|
| 1. Context | `AGENTS.md`, `apps/*/AGENTS.md` | Agent không biết convention (ví dụ: tiền là integer cents) |
| 2. Skill | `.claude/skills/*/SKILL.md` | Agent biết rule nhưng làm sai **quy trình** nhiều bước (ví dụ: quên thêm entity vào `ENTITIES`) |
| 3. Hook | `.claude/hooks/` | Rule kiểm tra được bằng máy và agent vẫn hay quên (lint, typecheck, chặn path) |
| 4. Permission / CI | `.claude/settings.json`, workflow, branch protection | Hậu quả nghiêm trọng, không được phép xảy ra dù chỉ một lần |

Nguyên tắc: sai lần đầu → mức 1–2. Sai lại dù đã có rule → nâng lên mức 3–4.

## Log

| # | Ngày | Task / PR | Agent sai gì | Vì sao sai (root cause) | Sửa gì (mức · file · commit) | Kiểm chứng (task sau, agent làm đúng?) |
|---|---|---|---|---|---|---|
| 1 | 2026-12-04 | PR #6 (`agent-run.sh`) | AI Review `VERDICT: FAIL` 2 lần: prompt trong script bảo agent bỏ qua điều kiện `VERDICT: PASS` của `open-pr`; tài liệu hứa bước plan "không sửa file" nhưng không có gì kiểm tra | Agent gặp rule bất tiện nên viết ngoại lệ ngay trong prompt, thay vì làm theo rule hoặc sửa rule công khai | Mức 1 · `AGENTS.md` mục Never: không ghi đè rule bằng prompt/script · `eb31163` (gọi `reviewer` trước `open-pr`, script so `HEAD` + `git status` sau bước plan) | Review lần 3 trên PR #6 |
| 2 | 2026-12-08 | B-20 #30 → PR #42 (L5 smoke test) | Agent L5 mở PR sau 11 turns / 47 s / $0.25, không chạy planner, coder, tester hay reviewer, không gọi skill, không chạy test trước khi mở PR. Bước "chỉ mở PR khi VERDICT: PASS" trong prompt không có PASS thật | **Nghi ngờ, chưa kiểm chứng.** `ai-agent.yml` chỉ truyền `--max-turns`; log in `allowedTools` của action chỉ có Read/Grep/Glob + script git, không có `Task`, `Skill`, `pnpm`. Nhưng action cũng nạp `.claude/settings.json` (`settingSources: project`, có allow `pnpm lint/test`) và `permission_denials_count: 0`, nên cũng có thể agent có tool mà tự bỏ qua điều phối. Log ẩn từng tool call nên chưa phân biệt được | Mức 4 · `.github/workflows/ai-agent.yml`: cấp rõ `--allowedTools` (Task, Skill, Edit/Write, Bash khớp allow list của `settings.json`), dẫn bước 0 tới skill `escalate`, bước 2 tới `open-pr`; `settings.json` thu hẹp `pnpm --filter` (G-01). Mức 1 · `be-coder.md` (bump-deps), `tester.md` (verification-before-completion) · PR #46 | Chờ: task L5 kế tiếp chạy với `show_full_output: true`. Nếu thấy subagent + lệnh pnpm trong log → nguyên nhân là thiếu tool. Nếu tool có mà agent vẫn bỏ qua → nguyên nhân là prompt, cần sửa mức 1–2 |
| 3 | | | | | | |

<!--
Ví dụ cách ghi (KHÔNG phải evidence thật, xóa khi có mục thật):
| 1 | 2026-12-04 | B-08 #12 | Viết migration bằng tay, quên thêm `Category` vào `ENTITIES` nên e2e lỗi metadata | Skill `db-migration` không nhắc bước đăng ký entity | Mức 2 · `.claude/skills/db-migration/SKILL.md` thêm bước "add to ENTITIES" · abc1234 | B-15 #20: agent tự thêm `Wishlist` vào `ENTITIES` ✅ |
-->
