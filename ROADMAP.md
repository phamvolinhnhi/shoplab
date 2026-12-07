# Roadmap L0 → L5 với ShopLab (khoảng 8–10 tuần)

Mỗi level có 3 phần: **Làm gì**, **Task** (xem `backlog/backlog.md`) và **Evidence**.
Điều kiện chuyển level lấy đúng từ cột "Điều kiện lên level tiếp theo" của framework.

> Quy tắc vàng: **mỗi task ghi 1 dòng vào `evidence/kpi/kpi-log.csv`**, mỗi PR gắn label
> `level:Lx` và điền phần "AI usage" trong PR template. Cuối lộ trình, `pnpm kpi` sẽ cho
> bảng so sánh L0 → L5 trên cùng các loại task: endpoint, page, bug, test.

---

## L0 – Traditional Developer · Tuần 1 · *baseline*

**Làm gì:** Tắt Copilot hoặc AI autocomplete. Tự code B-01, B-02, B-03: một task BE, một FE
và một fullstack.

**Evidence** (`evidence/L0/`):
- [ ] 3 PR có label `level:L0`, PR template ghi "AI usage: none"
- [ ] `kpi-log.csv`: thời gian thật của mỗi task. Đây là **baseline** cho các level sau
- [ ] Ghi chú: phần nào tốn thời gian nhất (TypeORM, viết e2e, CSS, debug…)

**→ Lên L1 khi:** dùng AI hằng tuần cho coding, debug, test, documentation.

---

## L1 – AI Prompt User · Tuần 1–2

**Làm gì:** Dùng ChatGPT, Claude hoặc Gemini trên web. Tự copy entity, service và component vào
prompt, rồi copy code trả về.

**Task:** B-04 → B-07

**Evidence:**
- [ ] `prompt-log.md`: ≥5 prompt (code, debug, test, docs) kèm % dùng được và những gì phải sửa
- [ ] 4 PR `level:L1`
- [ ] So sánh với L0: B-04 (sort API) với B-01 (search API), B-05 với B-02

**→ Lên L2 khi:** dùng AI trong IDE, cung cấp context repo và áp dụng coding rules.

---

## L2 – AI-Integrated Developer · Tuần 2–3

**Làm gì:** Dùng agent trong IDE (Claude Code, Cursor, Copilot Agent). Repo đã có sẵn:
- `AGENTS.md` (root) + `apps/api/AGENTS.md` + `apps/web/AGENTS.md`: rules theo từng app
- `CLAUDE.md`, và các skill trong `.claude/skills/`: `add-api-endpoint`, `add-page`, `db-migration`, `write-tests`

Giao task nhỏ đến trung bình, review diff. Khi agent làm sai, **sửa rules hoặc skill** thay vì chỉ sửa code.

**Task:** B-08 → B-11 (có migration đầu tiên do agent viết)

**Evidence:**
- [ ] Commit chỉnh `AGENTS.md`/skills + **1 skill tự viết** (ví dụ `add-admin-crud`)
- [ ] 4 PR `level:L2`, ghi rõ phần agent làm và phần bạn sửa
- [ ] `rules-changelog.md`: ≥3 lần "agent sai → thêm rule"
- [ ] Screenshot phiên agent trong IDE

**→ Lên L3 khi:** tự động hóa workflow nhiều bước: code → test → fix → docs/PR.

---

## L3 – Agentic Developer · Tuần 4–5

**Làm gì:** Giao **objective** (một feature fullstack), agent tự làm theo chuỗi:
entity + migration → API → e2e → UI → vitest → chạy CI local → sửa đến khi xanh → mở PR.

Cách chạy lặp lại được:
```bash
claude -p "Implement GitHub issue #12 end-to-end following AGENTS.md. \
Run pnpm lint, typecheck, test, test:e2e until green, then open a PR." --max-turns 40
```
Guardrail là CI (`ci.yml`, có Postgres service). Checkpoint review: bạn duyệt plan trước, sau đó review PR.

**Task:** B-12 → B-15

**Evidence:**
- [ ] `workflow.md`: input → các bước → output → checkpoint (vẽ sơ đồ)
- [ ] 4 PR + transcript phiên agent (`claude -p ... --output-format json > evidence/L3/logs/B-12.json`)
- [ ] **Time saving**: `pnpm kpi` cho thấy feature fullstack ở L3 tốn ít giờ người hơn L0/L1

**→ Lên L4 khi:** tách vai trò agent, có orchestration, nhiều agent chuyên biệt.

---

## L4 – Multi-Agent AI Developer · Tuần 6–7

**Làm gì:** Orchestration theo vai trò (`.claude/agents/`):

```
planner ──► be-coder ─┐
        └─► fe-coder ─┴─► tester ──► security-reviewer ──► reviewer ──► HUMAN approve
```
- `be-coder` chỉ sửa `apps/api/`, `fe-coder` chỉ sửa `apps/web/`. Đây là ví dụ rõ ràng về tách vai trò
- Job `review` trong `ci.yml`: reviewer agent tự review mọi PR sau khi CI xanh; job fail nếu dòng cuối không phải `VERDICT: PASS`
- Feature admin (B-16) bắt buộc có `security-reviewer`

**Task:** B-16 → B-19

**Evidence:**
- [ ] `orchestration.md`: sơ đồ, input/output từng agent, quality gate, escalation
- [ ] Log handoff: plan → diff BE/FE → bảng test → security findings → verdict
- [ ] Observability: link các lần chạy AI Review, số lỗi agent bắt được trước khi tới người
- [ ] Kết quả đo được: CI first-pass, số vòng review so với L2/L3

**→ Lên L5 khi:** agent vận hành end-to-end trong phạm vi rõ ràng, rất ít can thiệp.

---

## L5 – AI Employee / Autonomous Engineering · Tuần 7–10

**Làm gì:** Agent là *digital employee*: **issue `ai-ready` → plan → code → test → PR → report**.
Bạn chỉ thiết kế mục tiêu, policy, permission, governance, xử lý exception và approve cuối.

1. Điền `governance/*` **trước khi** bật agent
2. Bật branch protection cho `master`: required review từ CODEOWNERS + CI xanh, không cho bypass
3. Thêm secret `CLAUDE_CODE_OAUTH_TOKEN`, bật `ai-agent.yml`
4. Gắn `ai-ready` cho B-20 → B-27 và các issue mới. Gắn cả B-28 và B-29 để **kiểm chứng escalation**
5. Chạy **≥3 tuần, ≥20 task**. Mỗi tuần review exceptions và cập nhật rules/policy

**Evidence** (khớp cột Evidence của L5):
- [ ] **End-to-end delivery**: ≥20 issue → PR do agent tạo (`scripts/collect-evidence.sh L5`)
- [ ] **Audit trail**: Actions run, comment tiến độ của agent, approval của người trên từng PR
- [ ] **KPI**: automation ≥85% trong phạm vi, lead time, CI first-pass, revert rate
- [ ] **Cost/quality control**: chi phí/task, `--max-turns` + `timeout-minutes`, escalate đúng B-28/B-29
- [ ] **Human approval tại checkpoint**: screenshot branch protection, agent không có quyền merge
- [ ] 3 case study + video demo 3–5 phút
- [ ] Business impact: giờ tiết kiệm/tháng quy ra tiền

**Mục đích:** scale, governance, reliability, business impact.

---

## Lịch gợi ý

| Tuần | Level | Mốc |
|---|---|---|
| 1 | L0 | Baseline 3 task |
| 1–2 | L1 | Prompt log, 4 PR |
| 2–3 | L2 | Rules/skills, migration đầu tiên do agent viết |
| 4–5 | L3 | Feature fullstack end-to-end bằng 1 lệnh |
| 6–7 | L4 | Multi-agent + AI review + security review |
| 7–10 | L5 | Governance + autonomous agent ≥20 task + báo cáo tổng kết |
