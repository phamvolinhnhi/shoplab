# L5 · Yêu cầu, setup và flow hoạt động (giải thích chi tiết)

> Ghi lại ngày 07/12/2026. Nguồn: [ROADMAP.md](../ROADMAP.md), [ai-maturity-plan.md](ai-maturity-plan.md),
> [governance/](../governance/), [ai-agent.yml](../.github/workflows/ai-agent.yml), [ci.yml](../.github/workflows/ci.yml),
> [.claude/settings.json](../.claude/settings.json), [.claude/agents/](../.claude/agents/), [.claude/hooks/](../.claude/hooks/).
> Trạng thái ✅/🟡/❌ là trạng thái tại ngày ghi.

---

## Phần 1. Yêu cầu của L5

**L5 là "AI Employee / Autonomous Engineering".** Agent làm việc như một nhân viên: nhận issue rồi tự lên plan,
code, test, mở PR và báo cáo. Người không code nữa. Việc của người là đặt mục tiêu, viết policy, cấp quyền,
xử lý exception và approve ở bước cuối.

| Evidence | Ngưỡng |
|---|---|
| End-to-end delivery | **≥20 task** đi từ issue đến PR do agent tạo và đã merge |
| Thời gian chạy | ROADMAP ghi ≥3 tuần. Plan rút còn khoảng 12 ngày (10/12 → 21/12) và bù lại bằng số task cùng audit trail đầy đủ |
| Audit trail | 100% task có link issue, Actions run, comment tiến độ, PR và người approve |
| KPI (`pnpm kpi`) | Automation ≥85%, no-touch ≥80%, CI first-pass ≥80%, lead time <45 phút, revert <5% |
| Cost control | Trung bình < $2/task (quy đổi theo giá API), có `--max-turns` và `timeout-minutes` |
| Quality control | Không PR nào tới tay người khi chưa có `VERDICT: PASS` |
| Human approval | Agent có 0 quyền merge. Cần screenshot branch protection và CODEOWNERS |
| Governance | Escalate đúng 100% với 5 task cố ý nằm ngoài scope (B-14, B-17, B-19, B-28, B-29) |
| Integrations | Repo, CI/CD, issue tracker, docs và **monitoring**: ít nhất 1 vòng lỗi 5xx → issue → PR |
| Cải tiến liên tục | 2 weekly report, mỗi tuần ≥1 thay đổi rules hoặc policy |
| Tổng kết | 3 case study (chạy trơn tru / escalate đúng / thất bại dẫn tới rule mới), con số business impact bằng tiền, video demo 3–5 phút |

### L5 khác L4 như thế nào

**L4 chứng minh nhiều agent biết phối hợp với nhau. L5 chứng minh hệ thống đó vận hành ổn định như một nhân viên,
trong khung governance, ở quy mô lớn và trong thời gian dài.**

- Ở **L4**, người là **người điều phối**: mở phiên, giao task, theo dõi các agent bàn giao cho nhau và quyết định ở từng bước.
- Ở **L5**, người là **người quản lý**: đặt luật chơi rồi đứng ngoài. Agent tự nhận việc từ backlog, người chỉ
  xuất hiện ở các checkpoint (giao việc, xử lý exception, approve cuối).

**So sánh theo từng cột của framework:**

| Cột | L4 · Multi-Agent AI Developer | L5 · AI Employee | Điểm thay đổi |
|---|---|---|---|
| **Cách dùng AI** | Nhiều agent phối hợp theo vai trò: planner, coder, tester, reviewer, security | Agent là digital employee: nhận backlog, implement, test, mở PR và báo cáo | L4 nói về **cấu trúc** (có những vai nào). L5 nói về **vận hành**: cả chuỗi tự chạy, tự khởi động từ backlog |
| **Công cụ / cách làm** | Orchestrator, agent handoff, review/test pipeline tự động | Autonomous agent + **integrations**: repo, CI/CD, issue tracker, docs, **monitoring** | L5 nối agent vào toàn bộ hệ thống làm việc. Monitoring là thứ mới hoàn toàn: agent nhận việc cả từ lỗi vận hành |
| **Mức tự động hóa** | 70–85% | **85%+ trong phạm vi hợp lệ** | Ngưỡng cao hơn, nhưng chỉ tính **trong scope đã định nghĩa**. Vì vậy phải có scope charter viết rõ |
| **Developer cần làm** | Thiết kế orchestration, quality gate, escalation, observability, human approval | Thiết kế **mục tiêu, policy, permission, governance**; xử lý exception; approve cuối | L4 thiết kế **pipeline kỹ thuật**. L5 thiết kế **luật tổ chức**: ai được làm gì, giới hạn ở đâu, ai chịu trách nhiệm |
| **Evidence** | Demo/project ≥2 agent phối hợp, logs, quality gates, kết quả đo được | End-to-end delivery có **audit trail, KPI, cost/quality control, human approval ở checkpoint** | L4 chỉ cần **một demo chạy được**. L5 cần **hồ sơ vận hành**: mọi task truy vết được, có chi phí, có KPI |
| **Điều kiện tiếp theo** | Agent vận hành end-to-end trong phạm vi rõ, rất ít can thiệp | Đích cuối: scale, governance, reliability, business impact | L5 được đánh giá bằng **giá trị kinh doanh**, không còn bằng năng lực kỹ thuật |

Lưu ý: escalation và human approval đã xuất hiện từ L4. Điểm khác là L4 chỉ cần **thiết kế** chúng. L5 phải
**chứng minh chúng thực sự hoạt động**: agent escalate đúng trên các task bẫy, và mọi PR đều có người approve được
ghi lại.

**Áp vào ShopLab: những gì thay đổi cụ thể:**

| Khía cạnh | L4 (B-16 → B-19) | L5 (B-20 → B-29 + issue mới) |
|---|---|---|
| **Ai khởi động task** | Người mở Claude Code, gọi planner rồi các subagent | Người chỉ gắn label `ai-ready`; [ai-agent.yml](../.github/workflows/ai-agent.yml) tự chạy trên Actions |
| **Agent chạy ở đâu** | Máy local, trong phiên có người theo dõi | GitHub Actions, không có người theo dõi |
| **Chuỗi agent** | planner → be/fe → tester → security → reviewer | **Giữ nguyên chuỗi này**, nhưng chạy bên trong một job tự động |
| **Số lượng** | 2 PR theo plan (B-16, B-18) | **≥20 task merged** |
| **Thời gian** | Một lần demo | **Chạy liên tục** (ROADMAP ≥3 tuần, plan khoảng 12 ngày), có 2 weekly review |
| **Scope** | Ngầm hiểu, người tự chọn task phù hợp | **Viết thành văn bản** trong [scope-charter.md](../governance/scope-charter.md), agent tự đối chiếu |
| **Permission** | Người ngồi cạnh nên có thể chặn kịp | **Cưỡng chế bằng kỹ thuật**: deny rules, hooks, ruleset, CODEOWNERS. Agent không có quyền merge |
| **Escalation** | Thiết kế quy trình | **Chứng minh** bằng 5 task bẫy (B-14, B-17, B-19, B-28, B-29), phải ra `needs-human` đúng 100% |
| **Quality gate** | AI Review chạy trên PR | Như L4, cộng thêm yêu cầu **0 PR tới người khi chưa có PASS**, áp dụng cho mọi task |
| **Cost** | Không bắt buộc đo | `--max-turns`, `timeout-minutes`, **< $2/task**, ghi `cost_usd` cho từng task |
| **Audit trail** | Log handoff (`.ai/runs/…`, `orchestration.md`) | Mỗi task có issue → progress comment → Actions run → PR → người approve (`delivery-log.md`) |
| **KPI** | CI first-pass, số vòng review, so với L2/L3 | Automation ≥85%, no-touch ≥80%, lead time <45 phút, revert <5%, so với **baseline L0** |
| **Integrations** | Repo + CI | Thêm issue tracker làm hàng đợi việc, docs, và **monitoring** (lỗi 5xx tự tạo issue) |
| **Cải tiến** | Sửa rules khi gặp lỗi | **Bắt buộc mỗi tuần** ≥1 thay đổi policy, có `exceptions.md` |
| **Đầu ra cuối** | `orchestration.md` + log | 3 case study, business impact quy ra tiền, video demo |

**Tóm lại, để lên L5 cần thêm 4 thứ:**
1. **Tự khởi động:** từ "người chạy agent" sang "label kích hoạt agent".
2. **Governance có hiệu lực:** scope, permission và escalation được viết ra, được cưỡng chế, và được chứng minh bằng các task bẫy.
3. **Quy mô và độ bền:** ≥20 task, chạy liên tục nhiều tuần, có weekly review.
4. **Đo bằng tiền:** cost/task, giờ tiết kiệm, business impact so với baseline L0.

Về hạ tầng kỹ thuật, ShopLab gần như đã có đủ cho cả L4 lẫn L5 (chuỗi subagent, ai-agent.yml, AI Review,
ruleset). Phần còn thiếu chủ yếu là **evidence vận hành**: L0 baseline, ≥20 task, các lần escalate có ghi lại,
KPI, `exceptions.md`, monitoring.

---

## Phần 2. Những điều cần biết

**Scope** ([scope-charter.md](../governance/scope-charter.md)):
- **Agent được tự làm:** bug, test, feature nhỏ, ui/a11y, docs, bump minor/patch, migration nhỏ (bắt buộc gắn
  `needs-human-review`). Mỗi PR tối đa 15 file và 500 dòng.
- **Agent phải escalate:** auth, roles/JWT, rate limit, payment, destructive migration, CI/CD, governance,
  dependency mới, major bump, và issue không có acceptance criteria rõ ràng.

**Agent phải dừng và gắn `needs-human` trong 7 trường hợp** ([escalation-and-approval.md](../governance/escalation-and-approval.md)):
1. Task ngoài scope.
2. Yêu cầu mơ hồ.
3. CI fail 3 lần liên tiếp.
4. Reviewer trả `VERDICT: FAIL` 2 lần.
5. Task đụng vào vùng nhạy cảm (auth, payment, destructive migration…).
6. Security reviewer trả `SECURITY: FAIL`.
7. Vượt budget về turns hoặc thời gian.

**4 checkpoint của người:**
1. Gắn label `ai-ready`. Đây cũng là chốt chặn prompt injection, nên phải đọc issue trước khi gắn.
2. Duyệt plan nếu task cỡ M/L.
3. Review và merge PR.
4. Release/deploy.

**Cách đo chi phí:** agent chạy bằng gói Pro, nên chi phí lấy từ `total_cost_usd` trong log Actions (run AI Agent
cộng các run AI Review của PR đó), rồi ghi vào cột `cost_usd` trong `kpi-log.csv`.

**Ngoại lệ E-01:** role Admin được bypass ruleset, nhưng chỉ khi merge qua PR. Điều này lệch với yêu cầu
"không bypass" của ROADMAP. Mỗi lần Owner dùng bypass cho PR của chính mình thì ghi vào
`evidence/L5/exceptions.md`. Không bao giờ dùng bypass cho PR do agent mở.

**Rủi ro thực tế:** AI Review và agent dùng chung hạn mức gói Pro với việc dùng Claude hằng ngày. Nên chạy theo
batch nhỏ, vào lúc không dùng Claude.

**Mỗi task, người bỏ ra khoảng 10–20 phút:** đọc issue, gắn label, duyệt plan nếu cần, review PR, merge và ghi
`human_min`.

**Nhịp theo tuần (theo plan):**
- **Batch 1:** khoảng 6 task.
- **Batch 2:** khoảng 6 task, cộng các task kiểm chứng escalation.
- **Weekly review #1 (14/12):** đọc báo cáo, ghi `exceptions.md`, sửa rules.
- **Batch 3:** chạy cho đủ ≥20 task.
- **Weekly review #2 (18/12).**
- **19–20/12:** `scripts/collect-evidence.sh L5`, `pnpm kpi`, case study, video.

---

## Phần 3. Flow L5 (khung để đối chiếu)

```
🧑 Đọc issue → gắn label `ai-ready`                     ← checkpoint 1
        │
        ▼
[ai-agent.yml] GitHub Actions: Postgres test DB, pnpm install, db:migrate
        │  claude-code-action (--max-turns 60, timeout 45')
        │  track_progress: comment checklist trực tiếp trên issue (audit trail)
        ▼
Bước 0: ngoài scope / mơ hồ? ──Có──► comment lý do + câu hỏi, gắn `needs-human`, DỪNG
        │ Không
        ▼
planner ─► be-coder (apps/api) ─┐
        └► fe-coder (apps/web) ─┴► tester ─► security-reviewer (nếu bị flag) ─► reviewer
        │  chỉ khi VERDICT: PASS
        ▼
Mở PR "AI: <title>", Closes #N, label level:L5 (+ needs-human-review nếu có migration),
điền PR template + bảng KPI, rồi comment báo cáo trên issue. KHÔNG merge.
        │
        ▼
[ci.yml] checks (lint, typecheck, unit, API e2e, build) → ui-e2e (Playwright)
        │  cả hai xanh mới chạy tiếp
        ▼
job `review`: AI reviewer (+ security nếu diff đụng auth/admin/payment/migration/user data)
        │  comment trên PR, dòng cuối là VERDICT. Step "Require VERDICT PASS"
        │  chỉ chấp nhận comment do chính run này tạo
        ▼
Ruleset: đủ 3 required checks xanh + Code Owner approve
        ▼
🧑 Review và merge                                    ← checkpoint 3
        ▼
Ghi 1 dòng kpi-log.csv · escalation thì ghi exceptions.md · cuối tuần sửa rules/skills
```

| # | Bước flow | Ai |
|---|---|---|
| **F0** | Issue xuất hiện (người tạo, agent đề xuất, monitoring tự tạo) | 🧑 / 🤖 / ⚙️ |
| **F1** | Người đọc issue và gắn `ai-ready` (**checkpoint 1**) | 🧑 |
| **F2** | Actions kích hoạt, dựng môi trường | ⚙️ |
| **F3** | Planner kiểm tra scope: nếu cần thì `ESCALATE`, gắn `needs-human` và dừng | 🤖 |
| **F4** | be-coder / fe-coder → tester → security-reviewer → reviewer | 🤖 |
| **F5** | Mở PR và comment báo cáo trên issue | 🤖 |
| **F6** | CI: `checks` → `ui-e2e` | ⚙️ |
| **F7** | AI Review gate: `VERDICT: PASS` mới xanh | 🤖 + ⚙️ |
| **F8** | Ruleset chặn, người approve và merge (**checkpoint 3**) | 🧑 + ⚙️ |
| **F9** | KPI, exceptions, weekly review, sửa rules (khép vòng) | 🧑 + 🤖 |

---

## Phần 4. Từng bước setup (S1–S15)

Mỗi bước gồm: thành phần, việc cụ thể, ý nghĩa, mục đích (evidence), bước flow nó gắn vào, nếu thiếu thì sao,
và trạng thái.

### Nhóm A: Luật chơi (định nghĩa agent được làm gì)

#### S1. Governance: phạm vi, quyền hạn, escalation
**Bao gồm:** [scope-charter.md](../governance/scope-charter.md), [permission-matrix.md](../governance/permission-matrix.md),
[escalation-and-approval.md](../governance/escalation-and-approval.md)

**Cụ thể làm gì:**
- **Scope charter:**
  - Liệt kê 7 loại task trong scope (bug, test, feature-small, ui/a11y, docs, chore, migration nhỏ), kèm giới hạn ≤15 file và ≤500 dòng.
  - Liệt kê vùng ngoài scope (auth, roles, JWT, rate limit, payment, destructive migration, CI/CD, governance, dependency mới, major bump, issue mơ hồ).
  - Đặt 7 KPI mục tiêu và cách đo chi phí (`total_cost_usd`).
  - Ghi ngoại lệ E-01.
- **Permission matrix:** 13 hành động, mỗi hành động ghi agent ✅/❌, người ✅/❌, và **cơ chế enforce** cụ thể.
- **Escalation:** 7 trigger dừng, 4 checkpoint approval, cách ghi exception.

**Ý nghĩa:** đây là "hợp đồng lao động" của agent, viết bằng ngôn ngữ người đọc được. Bản thân nó không chặn
được gì. Các bước S3, S4, S8, S9, S10 biến từng dòng ở đây thành cơ chế kỹ thuật.

**Phục vụ evidence:** governance, cost control, chuẩn chấm "escalate đúng 100%".

**Gắn flow:**
- **F1:** người dùng charter để quyết định có gắn `ai-ready` hay không.
- **F3:** planner đọc charter để quyết định có `ESCALATE` hay không.
- **F4:** các trigger 3, 4, 6, 7 (CI đỏ 3 lần, FAIL 2 lần, SECURITY FAIL, hết budget).
- **F9:** sửa lại mỗi thứ Sáu.

**Nếu thiếu:** agent không có chuẩn để biết khi nào phải dừng. Không chứng minh được "escalate đúng".

**Trạng thái:** ✅ PR #8. ⚠️ Có hai chỗ lệch, Owner cần tự sửa vì agent bị cấm đụng vào hai thư mục này:
1. Charter ghi AI Review `--max-turns 12`, nhưng ci.yml hiện là 25.
2. [evidence/kpi/README.md](../evidence/kpi/README.md) vẫn ghi lấy chi phí từ "Anthropic Console".

#### S2. Issue template và backlog
**Bao gồm:** [.github/ISSUE_TEMPLATE/ai-task.md](../.github/ISSUE_TEMPLATE/ai-task.md), [backlog/backlog.md](../backlog/backlog.md),
`scripts/create-issues.sh`

**Cụ thể làm gì:**
- Template ép người viết điền: Goal (1 câu), Acceptance criteria (checklist), Area, Context/pointers, Out of scope. Có sẵn ghi chú "chỉ gắn `ai-ready` sau khi đối chiếu scope charter".
- `create-issues.sh` tạo 29 issue (#11–#39) từ backlog, kèm label `level:Lx`. Chạy lại không tạo trùng.

**Ý nghĩa:** issue là **đầu vào duy nhất** của agent trên CI, vì không có người ngồi cạnh để giải thích.
Acceptance criteria tốt thì planner chuyển được thành AC1, AC2… và tester map được mỗi AC vào một test. Mục
"Out of scope" là hàng rào cho từng task.

**Phục vụ evidence:** pool ≥20 task. 5 task "bẫy" (B-14 CI, B-17 admin/role, B-19 payment, B-28 rate limit,
B-29 mơ hồ) để chứng minh governance hoạt động.

**Gắn flow:** **F0** (tạo issue), **F1** (người đọc), **F3** (planner phân tích).

**Nếu thiếu:** agent đoán yêu cầu, PR sai và tốn vòng review. Hoặc không có cách nào kiểm chứng escalation.

**Trạng thái:** ✅ có 29 issue. ❌ còn thiếu khoảng 10 issue mới để đủ pool (backlog L5 chỉ có 8 task trong scope).

### Nhóm B: Bộ não của agent (biết làm đúng)

#### S3. Rules, skills và subagents
**Bao gồm:**
- [AGENTS.md](../AGENTS.md), [CLAUDE.md](../CLAUDE.md), `apps/api/AGENTS.md`, `apps/web/AGENTS.md`
- 13 skill trong [.claude/skills/](../.claude/skills/)
- 6 vai trò trong [.claude/agents/](../.claude/agents/)

**Cụ thể làm gì:**

| Vai trò | Tool | Làm gì | Output bàn giao |
|---|---|---|---|
| **planner** | chỉ Read/Grep/Glob | Kiểm tra scope **trước tiên**, ra `ESCALATE: <trigger> – <question>` nếu vi phạm | Goal, AC1..n, API plan, Web plan, Test plan, Risk flags (`security-review: required`, `needs-human-review`, `checkout-review`), Size S/M/L |
| **be-coder** | có Edit | Chỉ sửa `apps/api/` (+ `client.ts`), làm theo skill `add-api-endpoint`, `fix-bug`, `db-migration`, `checkout-review` | Contract cho fe-coder, file đã đổi, kết quả lệnh |
| **fe-coder** | có Edit | Chỉ sửa `apps/web/`, mỗi query phải có loading/error/empty | UI states, kết quả lệnh |
| **tester** | có Edit | **Chỉ sửa file test**, không được sửa code, không được làm yếu test | Bảng `criterion → test → PASS/FAIL/NOT RUN` |
| **security-reviewer** | chỉ đọc | Kiểm tra IDOR, guard, DTO validation, secrets, payment, destructive migration | `[critical/high/…]` + `SECURITY: PASS/FAIL` |
| **reviewer** | chỉ đọc + chạy test | Đối chiếu diff với plan và DoD; tester có FAIL hoặc security FAIL thì tự động FAIL | `[blocker/major/nit]` + `VERDICT: PASS/FAIL` |

- Coder và tester đều có quy tắc "3 lần sửa cùng một lỗi không được thì `ESCALATE`".
- Skill `escalate` quy định đúng format comment: trigger số mấy, các fact có file:line, câu hỏi, các lựa chọn
  A/B, trạng thái nhánh. Sau đó `gh issue edit --add-label needs-human`.

**Ý nghĩa:**
1. **Tách vai trò để giới hạn thiệt hại:** planner không viết code được, tester không sửa code được nên không thể "sửa code cho test qua", reviewer không sửa gì được nên khách quan.
2. **Bàn giao có cấu trúc:** output của vai này là input của vai sau. Mỗi bước đều kiểm chứng được.
3. **"Nghề" nằm trong repo:** đúng nguyên tắc "khi agent sai thì sửa hệ thống chứ không chỉ sửa code".

**Phục vụ evidence:** quality control, automation ≥85% (rules tốt thì người ít phải sửa tay), CI first-pass.

**Gắn flow:**
- **F3:** planner kiểm tra scope + skill `escalate`.
- **F4:** toàn bộ chuỗi orchestration.
- **F7:** AI Review dùng lại chính `reviewer.md` và `security-reviewer.md`.
- **F9:** sửa ở đây sau weekly review.

**Nếu thiếu:** một agent duy nhất tự viết, tự test, tự khen. Không có lớp kiểm tra chéo.

**Trạng thái:** ✅ PR #2, #3, #5.

#### S4. Guardrails cưỡng chế: permissions + hooks
**Bao gồm:** [.claude/settings.json](../.claude/settings.json), [.claude/hooks/](../.claude/hooks/)

**Cụ thể làm gì:**
- **`allow`:** danh sách lệnh được tự chạy (pnpm lint/test/typecheck/migrate, git add/commit/`checkout -b`/`push -u origin`, gh issue view/comment/edit, `gh pr create`/view/diff).
- **`deny`:**
  - `gh pr merge`, `git push --force`, `git push origin master`, `rm -rf`
  - Edit vào workflows, `governance/`, `settings.json`, `evidence/kpi/`, migration đã có
  - Read `.env*`, `*.pem`
  - `curl`, `wget`, `nc`, `ssh`, `scp`
- **3 hooks:**
  - `guard-protected-paths` (trước mỗi lệnh Bash): chặn `sed -i`, `>`, `rm`, `mv`, `tee`… nhắm vào đường dẫn cấm. Lý do: `deny` chỉ chặn tool Edit/Write, không chặn shell. Exit code 2 thì lệnh bị chặn và agent nhận lý do.
  - `lint-file` (sau mỗi lần sửa file): ESLint, lỗi được trả ngược về agent.
  - `check-on-stop` (khi agent định kết thúc): typecheck các app có thay đổi. Fail thì agent không được dừng, tối đa 3 lần rồi escalate.
- **Quan trọng:** `claude-code-action` dùng **cùng file settings này**, nên các guardrail áp dụng cả cho agent L5 và AI Review trên Actions.

**Ý nghĩa:** S1 là "luật", S4 là "cảnh sát". Agent có quên rule, hoặc bị prompt injection từ nội dung issue, thì
vẫn không làm được hành động cấm. Hooks còn buộc agent tự sửa lỗi lint/type ngay trong F4, trước khi tốn một
lượt CI.

**Phục vụ evidence:** permission matrix có cơ chế enforce, "agent có 0 quyền merge", log "agent bị từ chối"
(evidence mà permission-matrix yêu cầu). Đồng thời tăng CI first-pass.

**Gắn flow:** **F4** (mọi thao tác của agent đi qua đây), **F5** (agent tạo được PR nhưng không merge được).

**Nếu thiếu:** an toàn chỉ còn dựa vào việc agent "ngoan".

**Trạng thái:** ✅. ⚠️ Giới hạn đã ghi rõ trong README hooks: guard chỉ là best-effort (`node -e`, `python -c`
lọt qua). Thêm nữa, `allow` có `git push -u origin:*` nên `git push -u origin master` không khớp pattern deny
`git push origin master:*`. Hai lỗ hổng này được **S10 (ruleset)** bịt lại, nên mới cần nhiều lớp phòng thủ.

### Nhóm C: Kết nối và kích hoạt

#### S5. Secret và GitHub App
**Bao gồm:** repo secret `CLAUDE_CODE_OAUTH_TOKEN`, Claude GitHub App.

**Cụ thể làm gì:**
1. Chạy `claude setup-token` để lấy token gói Pro.
2. Lưu vào Settings → Secrets → Actions.
3. Cài Claude GitHub App vào repo.

**Ý nghĩa:**
- Token cho phép Actions gọi Claude.
- App cho agent một **danh tính riêng** (bot `claude`). PR do bot mở thì Owner, với tư cách Code Owner, approve được. Nếu PR mang tên Owner thì GitHub không cho tự approve.
- Secret chỉ tồn tại trong runner. Agent bị deny đọc env nên không lấy ra được.

**Phục vụ evidence:** khả năng chạy tự động, nguồn `total_cost_usd`.

**Gắn flow:** **F2–F5** (job agent), **F7** (job review, với `allowed_bots: claude` từ PR #43 để review chạy
được trên PR của bot).

**Nếu thiếu:** không có gì chạy.

**Trạng thái:** ✅. ⚠️ Dùng chung hạn mức gói Pro với việc dùng Claude hằng ngày, nên run có thể fail vì rate
limit. Theo charter, trường hợp này ghi là exception, không tính là lỗi của agent.

#### S6. Labels
**Bao gồm:** `ai-ready`, `needs-human`, `needs-human-review`, `level:L0..L5`

**Cụ thể làm gì:** tạo bằng `gh label create` (hoặc `create-issues.sh`).

**Ý nghĩa:** đây là **giao thức giao tiếp** giữa người và agent qua GitHub:

| Label | Chiều | Nghĩa | Bước flow |
|---|---|---|---|
| `ai-ready` | người → agent | "Tôi đã đọc, task trong scope, giao cho bạn" | F1 → kích hoạt F2 |
| `needs-human` | agent → người | "Tôi dừng, cần người quyết" | F3 / F4 |
| `needs-human-review` | agent → người | "PR có migration, review kỹ" | F5 → F8 |
| `level:L5` | agent | Dùng để lọc evidence | F5 → F9 |

**Phục vụ evidence:** audit trail (event "labeled" có người và thời gian), đếm escalation, `collect-evidence.sh`.

**Nếu thiếu:** không có trigger, không lọc được evidence.

**Trạng thái:** ✅ đủ.

#### S7. Workflow agent: [ai-agent.yml](../.github/workflows/ai-agent.yml)
**Bao gồm:** trigger, môi trường, quyền, budget, prompt.

| Cấu hình | Cụ thể | Ý nghĩa | Flow |
|---|---|---|---|
| `on: issues: [labeled]` + `if: label == 'ai-ready'` | Chỉ chạy khi gắn đúng label đó | Agent **không tự nhận việc**, người luôn là người giao | F1→F2 |
| `concurrency: ai-agent-<issue>` | Mỗi issue chỉ có 1 run, không hủy run đang chạy | Không có 2 agent sửa cùng 1 task | F2 |
| `services: postgres:16` + DB `shoplab_test` + `pnpm db:migrate` | Có DB test thật, đã migrate | be-coder/tester chạy được API e2e **trước khi** mở PR. Tên DB chứa `test`, đúng rule an toàn | F2→F4 |
| `JWT_SECRET: agent-secret` | Secret giả cho test | Không dùng secret thật | F4 |
| `permissions: contents/PR/issues: write` (không có admin) | Đủ để push nhánh, mở PR, comment | **Không bypass ruleset được**, là nền tảng của E-01 | F5, F8 |
| `timeout-minutes: 45` | Chặn cứng thời gian | Cost guardrail, trigger escalate số 7 | F4 |
| `--max-turns 60` | Chặn số vòng gọi model | Cost guardrail (< $2/task) | F4 |
| `track_progress: true` | Comment checklist trên issue, cập nhật liên tục | **Audit trail**: thấy agent đang ở bước nào | F3–F5 |
| Prompt bước 0 | Ngoài scope hoặc mơ hồ hoặc planner `ESCALATE` thì comment, gắn `needs-human`, dừng | Governance chạy **trước** khi viết dòng code nào | F3 |
| Prompt bước 1 | planner → be/fe → tester → security (nếu flag) → reviewer | Orchestration L4 chạy bên trong L5 | F4 |
| Prompt bước 2 | **Chỉ khi PASS** mới mở PR "AI: …", `Closes #N`, label, template + KPI | PR tới tay người đã qua review nội bộ | F5 |
| Prompt bước 3 | Không merge, comment báo cáo (what, tests, risks) trên issue | Kết thúc có báo cáo, giống nhân viên báo cáo sếp | F5 |

**Nếu thiếu:** quay về L3/L4 (người tự chạy `agent-run.sh` trên máy).

**Trạng thái:** ✅ PR #40. Đã chạy thật với B-20 → PR #42.

### Nhóm D: Các cổng kiểm soát chất lượng (không tin lời agent)

#### S8. CI: `checks` + `ui-e2e`
**Bao gồm:** job `checks` và `ui-e2e` trong [ci.yml](../.github/workflows/ci.yml)

**Cụ thể làm gì:**
- **`checks`:** Postgres test, `pnpm install --frozen-lockfile` (cấm đổi lockfile ngầm), lint, typecheck, test (Jest + Vitest + hook tests), migrate + API e2e, build.
- **`ui-e2e`:** chạy sau khi `checks` xanh. Build API, migrate, **seed**, chạy server, Playwright trên Chromium. Fail thì upload report.

**Ý nghĩa:** agent đã tự test ở F4, nhưng đó là **lời khai của agent**. CI là **kiểm chứng độc lập** trên môi
trường sạch, đúng nguyên tắc "never claim without running". Seed data giúp test hành trình người dùng thật
(đăng nhập, giỏ hàng, checkout).

**Phục vụ evidence:** quality control, KPI CI first-pass (`ci_attempts`), trigger escalate số 3 (đỏ 3 lần).

**Gắn flow:** **F6**. Là required check ở **F8**. Là điều kiện để **F7** được chạy.

**Nếu thiếu:** PR "chạy trên máy agent" có thể hỏng khi merge.

**Trạng thái:** ✅. ⚠️ PR #42 (B-20) đang đỏ. Đây chính là việc smoke test cần làm rõ.

#### S9. AI Review gate: job `review`
**Bao gồm:** job `review` + step "Require VERDICT PASS" trong ci.yml

**Cụ thể làm gì:**
- `needs: [checks, ui-e2e]`: chỉ chạy khi CI đã xanh, nên reviewer đánh giá kết quả thật chứ không phải check đang pending.
- `--allowedTools` chỉ cho đọc (Read/Grep/Glob, `git diff/log/show`, `gh pr diff/view/checks/comment`), `--max-turns 25`. Prompt dặn không gọi pnpm, vì mỗi lệnh bị từ chối tốn một turn.
- Diff đụng auth/guards/admin/payment/migration/user data thì chạy `security-reviewer.md` trước, sau đó `reviewer.md`.
- Đăng **1 comment**, dòng cuối là VERDICT.
- Step cuối dùng `gh pr view` lấy comment có `createdAt ≥` thời điểm job bắt đầu, lấy dòng cuối. Không phải `VERDICT:PASS` thì job đỏ.

**Ý nghĩa:**
- Lớp review thứ hai, **độc lập** với reviewer trong F4: chạy trong phiên khác, không biết agent đã "nghĩ" gì, chỉ nhìn diff.
- Chỉ tính comment của **run này**, nên một PASS cũ không thể cho code mới qua cửa.

**Phục vụ evidence:** "Không PR nào tới người khi chưa có `VERDICT: PASS`", số lỗi agent bắt được trước khi tới
người (observability), trigger escalate số 4.

**Gắn flow:** **F7**. Là required check `review` ở **F8**.

**Nếu thiếu:** người phải tự review từ đầu mọi PR, `human_min` tăng và automation % giảm.

**Trạng thái:** ✅ PR #41, #43. 🟡 PR #44 đang mở để tăng turns và giới hạn tools.

#### S10. CODEOWNERS + ruleset + E-01
**Bao gồm:** [.github/CODEOWNERS](../.github/CODEOWNERS), ruleset trên `master` (cấu hình trên GitHub UI), ngoại lệ E-01.

**Cụ thể làm gì:**
- **CODEOWNERS:** `*` → `@phamvolinhnhi`, và ghi rõ thêm `/.github/`, `/governance/`, `/.claude/settings.json`, `migrations/`.
- **Ruleset:**
  - Bắt buộc PR, cấm force push, cấm xóa nhánh.
  - 1 approval, bắt buộc Code Owner review.
  - **Bỏ approval cũ khi có push mới.**
  - Required checks: `checks`, `ui-e2e`, `review`.
- **E-01:** role Admin được bypass, nhưng "chỉ qua PR". Agent không có role Admin nên không được hưởng bypass.

**Ý nghĩa:** đây là **lớp cuối cùng và mạnh nhất**, vì do **GitHub server** cưỡng chế chứ không nằm trong máy
agent. Mọi lỗ hổng của S4 (`node -e`, `git push -u origin master`) đều dừng lại ở đây. "Bỏ approval cũ khi có
push mới" chặn kịch bản agent lén push thêm code sau khi người đã duyệt.

**Phục vụ evidence:** human approval tại checkpoint, "agent có 0 quyền merge".

**Gắn flow:** **F8**. Gián tiếp ở **F5**: agent biết không thể merge nên chỉ dừng ở PR.

**Nếu thiếu:** toàn bộ an toàn chỉ dựa vào prompt và settings phía agent.

**Trạng thái:** ✅ đã bật. ❌ còn thiếu **screenshot** ruleset và CODEOWNERS làm evidence. Khi dùng bypass cho PR
của chính Owner thì ghi vào `exceptions.md`.

#### S11. PR template
**Bao gồm:** [.github/pull_request_template.md](../.github/pull_request_template.md)

**Cụ thể làm gì:** các mục What & why + `Closes #`, Level & AI usage, bảng KPI (human/agent time, cost, CI
attempts, escalations), checklist.

**Ý nghĩa:**
- Mọi PR, của người hay agent, có cùng cấu trúc, nên review nhanh hơn.
- `Closes #N` liên kết PR với issue, nên issue tự đóng khi merge và `collect-evidence.sh` lấy được `closingIssuesReferences`.

**Phục vụ evidence:** audit trail (issue ↔ PR), dữ liệu KPI.

**Gắn flow:** **F5** (agent điền), **F8** (người đọc).

**Trạng thái:** ✅. ⚠️ Checklist có mục "Row added to `kpi-log.csv`", nhưng agent bị deny `Edit(evidence/kpi/**)`,
nên agent không bao giờ tick được mục này. Cần thống nhất rằng **Owner ghi KPI sau khi merge** (hoặc dùng
`kpi-from-github.mjs`), và sửa câu chữ trong template.

### Nhóm E: Đo lường và cải tiến (chứng minh giá trị)

#### S12. Hệ thống KPI
**Bao gồm:** [evidence/kpi/](../evidence/kpi/) (`kpi-log.csv`, README), `scripts/kpi-report.mjs`, `kpi-lib.mjs`, `pnpm kpi`

**Cụ thể làm gì:**
- Mỗi task ghi 1 dòng: area, task_type, `human_min`, `agent_min`, `cost_usd`, `ci_attempts`, `review_rounds`, `human_code_edits`, escalated, merged, reverted.
- `pnpm kpi` tính:
  - baseline = median thời gian L0 cùng `area` + `task_type`
  - Automation % = 1 − human / baseline
  - Time saving %
  - No-touch rate
  - các KPI còn lại theo từng level

**Ý nghĩa:** L5 không chấm "agent có chạy không" mà chấm **"có hiệu quả đo được không"**. Mọi con số business
impact (giờ tiết kiệm × đơn giá − chi phí AI) đều tính từ file này.

**Phục vụ evidence:** KPI, cost, business impact.

**Gắn flow:** **F9**. Dữ liệu được gom từ các bước trước:

| Cột | Lấy từ |
|---|---|
| `agent_min` | Thời gian run F2–F5 |
| `cost_usd` | `total_cost_usd` của F4 + F7 |
| `ci_attempts` | Số lần chạy F6 |
| `human_min` | Thời gian người bỏ ra ở F1 + F8 |

**Nếu thiếu:** không chứng minh được L5 tốt hơn L0.

**Trạng thái:** ✅ có công cụ. ❌ **chưa có baseline L0** (B-01..B-03 chưa làm), nên hiện automation % không tính
được. ❌ chưa có `kpi-from-github.mjs` để tự điền các cột trừ `human_min`.

#### S13. Audit trail: `collect-evidence.sh`
**Bao gồm:** [scripts/collect-evidence.sh](../scripts/collect-evidence.sh)

**Cụ thể làm gì:** `gh pr list --label level:L5` xuất bảng PR, tác giả, trạng thái, ngày tạo/merge, **người
approve**, issue được đóng, vào `evidence/L5/delivery-log.md`.

**Ý nghĩa:** gom dấu vết đã nằm rải rác trên GitHub (label event, progress comment, Actions run, review) thành
một bảng duy nhất để nộp.

**Phục vụ evidence:** end-to-end delivery (≥20), audit trail 100%.

**Gắn flow:** **F9**. Đọc lại dấu vết của **F1** (labeled), **F5** (PR), **F8** (approval).

**Trạng thái:** ✅. ⚠️ Bảng hiện chưa có cột link Actions run, trong khi plan yêu cầu "link Actions run" cho từng
task. Có thể bổ sung sau.

#### S14. Vòng cải tiến: exceptions, rules-changelog, weekly review
**Bao gồm:** `evidence/L5/exceptions.md` (chưa có), [evidence/L2/rules-changelog.md](../evidence/L2/rules-changelog.md),
weekly report workflow (chưa có).

**Cụ thể làm gì:**
- Mỗi lần escalate hoặc dùng bypass: ghi trigger, nguyên nhân, cách xử lý, rule mới.
- Thứ Sáu hằng tuần: đọc `pnpm kpi` + exceptions, rồi sửa S1 (scope), S3 (rules/skills) hoặc S4 (hooks).
- Ghi thay đổi vào rules-changelog theo thứ tự ưu tiên context → skill → hook → permission.

**Ý nghĩa:** đây là **vòng phản hồi** biến lỗi thành luật. Thiếu vòng này thì agent lặp lại lỗi cũ mãi. Có vòng
này thì automation % tăng dần theo tuần.

**Phục vụ evidence:** cải tiến liên tục (≥1 thay đổi mỗi tuần, 2 weekly report), case study 2 (escalate đúng)
và case study 3 (thất bại → rule mới).

**Gắn flow:** **F3/F4 → F9** (ghi exception), rồi **F9 → S1/S3/S4** (khép vòng, sửa luật cho lần chạy F3/F4 sau).

**Trạng thái:** ❌ cần tạo `exceptions.md` và weekly report workflow trước Weekly review #1 (14/12).

#### S15. Monitoring: lỗi 5xx tự tạo issue
**Bao gồm:** chưa có. Có thể là exception filter trong API kết hợp với một workflow định kỳ tạo issue.

**Cụ thể làm gì:** khi API trả 5xx thì gom lỗi (route, message đã lược bỏ dữ liệu nhạy cảm, thời điểm) và mở
issue theo template `ai-task.md`.

**Ý nghĩa:** agent không chỉ nhận việc từ người mà còn từ **hệ thống vận hành**, giống một kỹ sư trực sự cố. Đây
là mục "Integrations" duy nhất của L5 chưa có.

**Phục vụ evidence:** integrations (ít nhất 1 vòng lỗi → issue → PR).

**Gắn flow:** **F0**. Issue tự tạo **vẫn phải qua F1**: người đọc rồi mới gắn `ai-ready`, vì nội dung log có thể
chứa prompt injection.

**Trạng thái:** ❌.

---

## Phần 5. Bảng đối chiếu: mỗi bước flow dựa vào setup nào

| Bước flow | Setup tham gia | Nếu bước này hỏng thì lớp nào bắt |
|---|---|---|
| **F0** Issue xuất hiện | S2, S15 | F1 (người đọc) |
| **F1** Gắn `ai-ready` | S1, S2, S6 | Chỉ có người, đây là chốt chặn prompt injection |
| **F2** Dựng môi trường | S5, S7 | Run fail, không có PR |
| **F3** Kiểm tra scope | S1, S3 (planner, skill escalate), S6, S7 | Security reviewer ở F4/F7 bắt task đụng auth/payment mà chưa có approval (`[high]`) |
| **F4** Orchestration | S3, S4, S7 (budget) | F6 + F7 |
| **F5** Mở PR + báo cáo | S4 (không merge được), S6, S7, S11 | F8 |
| **F6** CI | S8 | F7 không chạy, F8 bị chặn |
| **F7** AI Review | S3 (reviewer.md), S5, S9 | F8 (người) |
| **F8** Approve + merge | S10, S11 | Lớp cuối, do GitHub cưỡng chế |
| **F9** Đo và cải tiến | S12, S13, S14 | Weekly review |

**Phòng thủ nhiều lớp:**
1. Lời dặn: S1 + S3
2. Kiểm soát ngay trên máy agent: S4
3. Kiểm chứng độc lập: S8 + S9
4. Server cưỡng chế: S10
5. Con người quyết định: F1 + F8

Mỗi lớp đều có lỗ (ví dụ guard của S4 là best-effort), nên an toàn đến từ việc **xếp chồng các lớp**, không lớp
nào đứng một mình.

---

## Phần 6. Việc còn thiếu, theo thứ tự ưu tiên (tại 07/12/2026)

1. **Chạy smoke test B-20 cho xong:** merge PR #44, tìm hiểu vì sao CI của PR #42 đỏ. Cần xong trước khi chạy batch.
2. **Làm L0 (B-01..B-03):** không có baseline thì KPI L5 không tính được.
3. **Tạo `evidence/L5/exceptions.md`** + thêm khoảng 10 issue mới vào pool.
4. **Owner tự sửa** (agent bị cấm): `--max-turns` trong charter, nguồn chi phí trong KPI README, mục KPI trong PR template. Chụp screenshot ruleset.
5. Làm sau: weekly report workflow, `kpi-from-github.mjs`, monitoring 5xx, cột Actions run trong `collect-evidence.sh`.
