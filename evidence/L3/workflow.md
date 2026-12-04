# L3 workflow · 1 issue = 1 lệnh

**Lệnh:** `scripts/agent-run.sh <issue-number>` (thêm `--yes` để bỏ checkpoint plan, chỉ dùng cho task cỡ S).

## Sơ đồ

```mermaid
flowchart LR
  A[Issue có AC<br/>Owner gắn label] --> B[1. Plan<br/>agent đọc issue,<br/>không sửa file]
  B -->|ESCALATE| X[needs-human<br/>+ comment lý do]
  B --> C{Checkpoint 1<br/>Owner duyệt plan}
  C -->|không| Y[Dừng, tự resume<br/>claude --resume]
  C -->|có| D[2. Implement<br/>branch, code, test]
  D --> E[lint · typecheck · test · API e2e]
  E -->|đỏ, tối đa 3 lần cùng lỗi| D
  E -->|3 lần vẫn đỏ| X
  E -->|xanh| R[reviewer subagent<br/>+ security-reviewer nếu cần]
  R -->|FAIL lần 1| D
  R -->|FAIL lần 2 / SECURITY FAIL| X
  R -->|VERDICT: PASS| F[open-pr<br/>Closes #N, level:Lx]
  F --> G[CI + AI Review]
  G --> H{Checkpoint 2<br/>Owner review + merge}
```

## Input → bước → output

| Bước | Input | Agent làm | Output |
|---|---|---|---|
| 0. Chuẩn bị | Issue mở, có acceptance criteria và label `level:Lx` | Script kiểm tra: đang ở `master`, tree sạch (bỏ qua `evidence/*/logs/`), DB e2e có chữ `test`, issue có label level | Task id (`B-xx`), level từ label `level:Lx` |
| 1. Plan | Issue + `AGENTS.md`, `scope-charter.md` | Đọc issue và code, viết plan (AC dạng test được, file, contract, migration, test, skill, branch). Không được sửa file: chặn tool `Edit,Write,...`; lệnh shell trong allow-list vẫn chạy được nên script so `HEAD` + `git status` trước/sau, đổi thì dừng | Plan in ra terminal, hoặc `ESCALATE` (agent tự comment + gắn `needs-human`) |
| 2. Implement | Plan đã duyệt, cùng session | Dùng skill phù hợp (`/fix-bug`, `/add-api-endpoint`, `/add-page`, `/db-migration`...), chạy vòng code → test → sửa | Branch + commit theo Conventional Commits |
| 3. Kiểm chứng | Code | `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e` (nếu đụng `apps/api`). Hook ESLint sau mỗi edit, hook typecheck khi dừng | Tất cả xanh, hoặc escalate sau 3 lần |
| 3b. Review | Commit trên branch | Subagent `security-reviewer` (nếu diff đụng auth, admin, payment, migration, user data) rồi `reviewer` trên `git diff master...HEAD`. FAIL thì sửa và chạy lại | `VERDICT: PASS`, hoặc escalate khi FAIL lần 2 / `SECURITY: FAIL` |
| 4. PR | Diff xanh + `VERDICT: PASS` | Skill `open-pr`: template đầy đủ, `Closes #N`, label `level:Lx` (+ `needs-human-review` nếu có migration) | PR URL + báo cáo cuối |
| 5. Gate | PR | CI (`ci.yml`, có UI e2e) + AI Review (`VERDICT`) | Owner approve và merge |

## Checkpoint của người

1. **Trước khi chạy:** đọc issue, đảm bảo nằm trong `governance/scope-charter.md` (chốt chặn prompt injection).
2. **Duyệt plan** (bước 1): trả lời `y` trong terminal. Plan sai thì trả lời `N` và sửa issue hoặc resume tay.
   Chạy không có terminal (pipe, cron) thì script đọc câu trả lời từ stdin; rỗng nghĩa là không duyệt.
3. **Review PR:** sau khi CI và AI Review xanh. Agent không có quyền merge.

## Guardrail

- Ngân sách: plan tối đa 15 turn, implement `MAX_TURNS` (mặc định 40).
- Quyền: `.claude/settings.json` (allow/deny) áp dụng cả ở chế độ `-p`; lệnh ngoài allow-list bị từ chối, không hỏi.
  Hook `guard-protected-paths` chặn ghi vào `governance/`, workflows, migrations cũ.
- DB: script export `DATABASE_URL` trỏ tới DB test, ghi đè `apps/api/.env`, nên e2e không chạm DB dev.
- Không khởi động server: UI e2e để CI chạy, agent ghi vào mục "Not verified".

## Evidence mỗi lần chạy

- Transcript: `evidence/<level>/logs/<task>/01-plan.json`, `02-run.json` (có `total_cost_usd`, `num_turns`, `duration_ms`).
- Script in ra `agent_min` và `cost_usd` để Owner điền vào `evidence/kpi/kpi-log.csv`
  (cùng `human_min` = thời gian đọc issue + duyệt plan + review PR).
- Số thao tác tay: đọc issue, gõ lệnh, `y`, review + merge = 4 thao tác nếu không có sửa tay.

## Chuẩn bị một lần

```bash
docker compose up -d db
docker compose exec db createdb -U shoplab shoplab_test   # DB cho e2e
gh auth status                                            # gh đã đăng nhập (cần gh ≥ 2.14 cho `gh label`)
scripts/create-issues.sh                                  # labels level:L0..L5 + issues
```
Issue tạo tay phải có label `level:Lx`, nếu không script dừng. Transcript các lần chạy trước nằm
chưa commit trong `evidence/*/logs/` (script bỏ qua chúng); Owner commit chúng cùng evidence của level.
DB khác: `E2E_DATABASE_URL=postgresql://.../xxx_test scripts/agent-run.sh 12`.
