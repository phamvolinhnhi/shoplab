# Escalation & Human Approval

## Khi nào agent phải dừng (label `needs-human` + comment lý do)
1. Task ngoài `scope-charter.md`
2. Acceptance criteria mơ hồ hoặc mâu thuẫn
3. CI fail 3 lần liên tiếp sau khi agent tự sửa
4. Reviewer agent trả `VERDICT: FAIL` 2 lần
5. Chạm vào auth/roles, payment, destructive migration, dependency mới hoặc major bump
6. `security-reviewer` trả `SECURITY: FAIL`
7. Vượt budget: `--max-turns` hoặc `timeout-minutes`

## Human approval checkpoints
| # | Checkpoint | Ai | Bằng chứng |
|---|---|---|---|
| 1 | Gắn `ai-ready` (xác nhận task trong scope) | Owner | Event "labeled" trên issue |
| 2 | Plan với task size M/L | Owner | Comment "Plan approved" |
| 3 | Review và merge PR (bắt buộc với PR có `needs-human-review`) | Owner | GitHub PR approval |
| 4 | Release/deploy | Owner | Environment approval |

## Xử lý exception
- Mỗi lần escalate: ghi vào `evidence/L5/exceptions.md` (nguyên nhân, cách xử lý, rule mới).
- Cuối tuần: cập nhật `AGENTS.md`, skills hoặc scope để giảm escalate lặp lại.
