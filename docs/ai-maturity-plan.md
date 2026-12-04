# Kế hoạch đạt L5 trong 3 tuần · ShopLab

**Mục tiêu:** đạt L5 trước **21/12/2026**.

**Chiến lược:** làm nhanh L1–L4, chỉ đủ evidence để chuyển level, và dồn thời gian cho L5.

**Cách đọc file:** bổ sung cho [ROADMAP.md](../ROADMAP.md). ROADMAP nói mỗi level cần gì; file này nói làm gì, ai làm, ngày nào.

## Trạng thái (cập nhật 04/12/2026)

**Tiến độ:** hạ tầng đi trước lịch, task thì đi sau. Đã merge 7 PR (#1–#7): plan + KPI + hooks, viết lại rules (`AGENTS.md`, `CLAUDE.md`), skills, deny rules, prompt subagent, **`scripts/agent-run.sh` + `evidence/L3/workflow.md` (L3, xong sớm)**, baseline backlog + `create-issues.sh` chạy lại được. Khởi động còn 0.4 (scope-charter **chưa commit**, đang nằm trong working tree của `master`) và 0.5 (0 issue). **L0 chưa bắt đầu, chậm khoảng 3 ngày** so với lịch gốc: tuần 1 đã xếp lại từ 04/12 (mục 3), ngày buffer dời sang 08/12, L5 vẫn giữ mốc 10/12.

| Hạng mục | Trạng thái | Ghi chú |
|---|---|---|
| Git + GitHub remote | ✅ Xong | `origin` = `phamvolinhnhi/shoplab` |
| Tên nhánh | ✅ Xong | **`master`**. Mọi tham chiếu `main` đã đổi (PR #1) |
| Plan, hooks, KPI script, `rules-changelog.md` | ✅ Xong | Đã vào `master` (PR #1). Hooks đang chạy qua `.claude/settings.json` |
| Rules + skills + subagents | ✅ Xong | `AGENTS.md`/`CLAUDE.md` (PR #2), 13 skills (PR #3), deny rules đọc env + network (PR #4), prompt subagent (PR #5) |
| L3: `agent-run.sh` + `workflow.md` | ✅ Xong sớm | PR #6, review nits PR #7. Sẵn sàng dùng cho B-12, B-13 |
| `.vscode/` | ✅ Ignored | `.gitignore` đã bỏ qua `.vscode/` (PR #1) |
| CODEOWNERS | ✅ Xong | `@phamvolinhnhi`, có hiệu lực trên `master` (PR #1) |
| `scope-charter.md` | 🟡 Chưa commit | Nội dung đã điền (Owner, ngày, < $2/task quy đổi giá API, cách đo chi phí, ngoại lệ E-01) nhưng đang là thay đổi chưa commit trên `master`. Nhánh `docs/scope-charter` cũ đã lỗi thời (tách từ trước PR #2): tạo nhánh mới từ `master` hiện tại rồi mở PR, xóa nhánh cũ |
| `ai-review.yml` | 🟡 Chưa commit | Thay đổi local: reviewer đọc CI bằng `gh pr checks`, check pending = "not verified". Gộp vào PR cùng scope-charter hoặc PR riêng (bạn tự sửa, agent không được đụng workflows) |
| `gh` | ✅ Xong | Đã cài và `gh auth login` |
| Labels | 🟡 Một phần | Có `ai-ready`, `needs-human`, `needs-human-review`, `level:L5`. Thiếu `level:L0`…`level:L4`: `create-issues.sh` sẽ tạo |
| Issues | ❌ Chưa | 0 issue. `create-issues.sh` đã an toàn khi chạy lại (PR #7): chạy ngay hôm nay |
| Secret `CLAUDE_CODE_OAUTH_TOKEN` + Claude GitHub App | ✅ Xong | AI Review **đã chạy thật** (PR #6: `VERDICT: FAIL` 2 lần, rồi PASS). Còn xác nhận `total_cost_usd` có trong log để điền `cost_usd` |
| Repo visibility | ✅ Public | Chuyển sang public để dùng ruleset miễn phí |
| Branch protection (ruleset) | ✅ Bật | Cấm xóa nhánh, cấm force push, bắt buộc PR, Code Owners review, **1 approval**, bỏ review cũ khi có push mới; required checks `checks`, `ui-e2e`, `review`. Bypass: role Admin, chỉ qua PR. Còn chụp screenshot |
| ⚠️ Bypass cho Admin | 🟡 Chờ commit | Ghi lý do, biện pháp, điều kiện xem lại trong ngoại lệ E-01 (`scope-charter.md`) |
| ⚠️ Required check `review` | 🟡 Chưa chặn được verdict | Job `review` xanh cả khi `VERDICT: FAIL`. Sửa trước L4 (việc song song 07/12) |
| `rules-changelog.md` | 🟡 1/3 mục | Mục #1 từ PR #6 (agent tự viết ngoại lệ cho rule trong prompt). Cần thêm 2 mục thật trong L2 |
| L0: B-01..B-03 | ❌ Chưa | `kpi-log.csv` chỉ có header |
| `evidence/kpi/README.md` | ❌ Chưa | Agent không được sửa: bạn sửa 2 chỗ: (1) "baseline giờ tự tính từ L0, cột `baseline_min` chỉ là dự phòng"; (2) cột `cost_usd` lấy từ `total_cost_usd` trong log Actions (theo `scope-charter.md`), không phải Anthropic Console |

## 1. Giả định và đánh đổi

| | |
|---|---|
| Thời gian của bạn | Khoảng **65–70 giờ** trong 3 tuần: tuần 1 khoảng 30h (gần full-time), tuần 2 khoảng 20h, tuần 3 khoảng 15h |
| Bắt đầu / kết thúc | Thứ Ba 01/12/2026 → Thứ Hai 21/12/2026. 01–04/12 dùng cho hạ tầng; L0–L4 dồn vào 04–08/12 |
| L1–L4 | Mỗi level **2 PR** + evidence tối thiểu (thay cho 4 PR như ROADMAP) |
| L5 chạy thật | **Khoảng 12 ngày (10/12 → 21/12), ≥20 task, 2 lần review hằng tuần.** ROADMAP ghi ≥3 tuần. Bù lại bằng số task và audit trail đầy đủ. Điểm lệch thứ hai: ruleset cho Admin bypass qua PR (xem Trạng thái) |
| Task L1–L4 chưa làm | Chuyển sang **pool L5** nên vẫn được dùng, không bỏ |

**Rủi ro khi làm dồn L1–L4:** framework đánh giá theo "cách làm việc hằng ngày". Cách giảm rủi ro: trong suốt giai đoạn L5, bạn vẫn dùng hằng ngày rules, skills, hooks (L2), lệnh chạy 1 bước (L3) và quality gate (L4). Evidence sử dụng hằng ngày vì vậy tiếp tục tích lũy trong L5.

## 2. Evidence tối thiểu để chuyển level

| Level | PR | Evidence bắt buộc |
|---|---|---|
| L0 | B-01, B-02, B-03 (làm tay) | 3 dòng KPI với thời gian thật; ghi chú phần tốn thời gian nhất |
| L1 | B-04, B-05 | ≥5 prompt trong prompt log (code, debug, test, docs); so sánh B-04 với B-01 và B-05 với B-02 |
| L2 | B-08 (migration), B-10 | `rules-changelog.md` ≥3 mục; 1 skill tự viết; hooks; screenshot phiên agent |
| L3 | B-12, B-13 | `workflow.md`; transcript 2 lần chạy; số thao tác tay; time saving so với B-03 |
| L4 | B-16 (bắt buộc security review), B-18 | `orchestration.md`; log handoff; các lần chạy AI Review; approval sau `VERDICT: PASS` |

## 3. Lịch 3 tuần

Ký hiệu người làm: 🧑 = bạn · 🤖 = Claude làm được · ✍️ = Claude soạn nháp, bạn dán vào.
Những file agent không được sửa (`.github/workflows/`, `governance/`, `.claude/settings.json`, `evidence/kpi/`) thuộc nhóm ✍️ hoặc 🧑.

### Tuần 1 (01/12 → 08/12): L0 → L4 (~30h, đã xếp lại 04/12)

Lịch gốc đặt L0 vào 01–02/12. Thời gian đó đã dùng để dựng hạ tầng (PR #1–#7), nên L0–L4 dồn vào 04–07/12. Bù lại: L3 không còn phải dựng công cụ, chỉ chạy `agent-run.sh`.

| | Ngày | Việc | Ai | Kết quả |
|---|---|---|---|---|
| [x] | T3 01/12 | **Khởi động 0.1:** `git init`, push lên GitHub (`phamvolinhnhi/shoplab`, commit `72de892`) | 🧑 | Có repo |
| [x] | T3 01/12 | **Khởi động 0.2:** dùng `master` làm nhánh chính (PR #1) | 🧑 + 🤖 | Workflow và branch protection trỏ đúng nhánh |
| [x] | T3 01/12 | **Khởi động 0.3:** CODEOWNERS → `@phamvolinhnhi` (PR #1) | 🧑 | Có người duyệt bắt buộc thật |
| [x] | T3 01/12 | **Khởi động 0.6:** repo public, ruleset active (03/12). Còn chụp screenshot | 🧑 | Screenshot làm evidence L5 |
| [x] | T3 01/12 | **Khởi động 0.7:** commit `docs/ai-maturity-plan.md` (PR #1) | 🧑 | Plan nằm trong repo |
| [x] | T4–T6 02–04/12 | **Hạ tầng (ngoài kế hoạch gốc):** rules (PR #2), skills (PR #3), deny rules (PR #4), subagents (PR #5), `agent-run.sh` (PR #6), backlog baseline (PR #7) | 🧑 + 🤖 | L2/L3 sẵn công cụ |
| [ ] | T6 04/12 | **Khởi động 0.4:** nhánh mới từ `master` → commit `scope-charter.md` (+ `ai-review.yml`) → PR → merge. Xóa nhánh `docs/scope-charter` cũ | 🧑 | Governance có hiệu lực |
| [ ] | T6 04/12 | **Khởi động 0.5:** chạy `scripts/create-issues.sh` | 🧑 | 29 issue + labels `level:L0..L5` |
| [ ] | T6 04/12 | **L0:** B-01 (tắt AI, bấm giờ) | 🧑 | 1 dòng KPI |
| [ ] | T7 05/12 | **L0:** B-02, B-03. Ghi KPI + phần tốn thời gian nhất | 🧑 | Baseline xong |
| [ ] | T7 05/12 | **L1:** B-04 bằng chat web (bắt đầu prompt log) | 🧑 | |
| [ ] | CN 06/12 | **L1:** B-05; prompt log ≥5 prompt | 🧑 | Evidence L1 |
| [ ] | CN 06/12 | **L2:** B-08 (migration), B-10 bằng Claude Code; thêm 2 mục `rules-changelog.md`; chọn 1 skill tự viết | 🧑 + 🤖 | Evidence L2 |
| [ ] | T2 07/12 | **L3:** B-12, B-13, mỗi task 1 lệnh `scripts/agent-run.sh <issue>`; lưu transcript `evidence/L3/logs/` | 🧑 + 🤖 | Evidence L3 |
| [ ] | T2 07/12 | **L4:** B-16 (có security-reviewer), B-18 bằng multi-agent | 🧑 + 🤖 | Evidence L4 |
| [ ] | T3 08/12 | **Buffer:** hoàn thiện evidence L0–L4, chạy `pnpm kpi` lần đầu, dán workflow L5 | 🧑 + 🤖 | L0–L4 đóng |

**Việc Claude làm song song trong tuần 1** (xong trước ngày cần dùng):

| | Hạn | Việc | Ai |
|---|---|---|---|
| [x] | 01/12 | `.gitignore`: transcript lưu vào `evidence/L3/logs/` | 🤖 |
| [x] | 02/12 | `kpi-report.mjs`: baseline = median thời gian L0 cùng `area` + `task_type` | 🤖 |
| [x] | 03/12 | `rules-changelog.md` + 3 hooks (lint, typecheck, chặn path) (PR #1) | 🤖 + ✍️ |
| [x] | 04/12 | `scripts/agent-run.sh` + `evidence/L3/workflow.md` (PR #6, #7) | 🤖 |
| [ ] | 06/12 | Handoff ra file `.ai/runs/<issue>/NN-<role>.md` + `evidence/L4/orchestration.md` | 🤖 |
| [ ] | 06/12 | Nháp `ai-review.yml`: job fail khi `VERDICT: FAIL` (phải có trước L4 07/12) | ✍️ |
| [ ] | 08/12 | Nháp `ai-agent.yml` 2 pha + khởi động API/seed DB cho Playwright; weekly report workflow; monitoring | ✍️ |
| [ ] | 08/12 | `scripts/kpi-from-github.mjs` (KPI tự động, bạn chỉ điền `human_min`) | 🤖 |

### Tuần 2 (09/12 → 14/12): dựng và chạy L5 (~20h)

| | Ngày | Việc | Ai | Kết quả |
|---|---|---|---|---|
| [ ] | T4 09/12 | Dán các workflow còn lại nếu 08/12 chưa xong. (Đã làm sớm: secret, `review` là required check) | 🧑 | Hệ thống L5 bật |
| [ ] | T4 09/12 | **Smoke test** với B-20: label → plan → PR → CI → AI Review → approve. Sửa lỗi cấu hình | 🧑 + 🤖 | 1 task end-to-end chạy được |
| [ ] | T5 10/12 | Tạo thêm khoảng 10 issue (agent đề xuất từ coverage gap, TODO, monitoring; bạn duyệt). **Batch 1:** gắn `ai-ready` cho khoảng 6 task | 🧑 | L5 bắt đầu tính |
| [ ] | T6–CN 11–13/12 | **Batch 2:** khoảng 6 task + các task kiểm chứng escalation (B-14, B-19, B-28, B-29) | 🧑 | Escalation có evidence |
| [ ] | T2 14/12 | **Weekly review #1:** đọc báo cáo, ghi `exceptions.md`, sửa rules/skills/scope | 🧑 + 🤖 | ≥1 thay đổi policy |

### Tuần 3 (15/12 → 21/12): đủ 20 task và tổng kết (~15h)

| | Ngày | Việc | Ai | Kết quả |
|---|---|---|---|---|
| [ ] | T3–T5 15–17/12 | **Batch 3:** chạy cho đủ ≥20 task merged | 🧑 | ≥20 task |
| [ ] | T6 18/12 | **Weekly review #2** + cập nhật rules/policy | 🧑 + 🤖 | ≥1 thay đổi policy |
| [ ] | T7–CN 19–20/12 | `collect-evidence.sh L5`, `pnpm kpi`, 3 case study, business impact, video demo 3–5 phút | 🧑 + 🤖 | Bộ evidence L5 |
| [ ] | T2 21/12 | Buffer + nộp | 🧑 | **Xong L5** |

**Mỗi task L5 bạn chỉ cần:** đọc issue trước khi gắn label (chốt chặn prompt injection), duyệt plan nếu task cỡ M/L, review và merge PR. Khoảng 10–20 phút mỗi task.

## 4. Pool task L5 (cần ≥20)

| Nhóm | Task | Số lượng |
|---|---|---|
| Trong scope, từ backlog L5 | B-20..B-27 | 8 |
| Trong scope, chuyển từ L1–L4 | B-06, B-07, B-09, B-11, B-15 (có migration nên cần `needs-human-review`) | 5 |
| Issue mới (coverage gap, TODO, monitoring) | Bạn duyệt | khoảng 10 |
| **Kiểm chứng escalation** (phải ra `needs-human`) | B-14 (sửa CI), B-17 (admin/role), B-19 (payment), B-28 (rate limit), B-29 (mơ hồ) | 5 |
| **Tổng** | | **khoảng 28** (≥20 merged) |

## 5. Checklist evidence L5

| | Evidence | Artifact | Ngưỡng |
|---|---|---|---|
| [ ] | End-to-end delivery | `evidence/L5/delivery-log.md` (`scripts/collect-evidence.sh L5`) | ≥20 task merged |
| [ ] | Audit trail | Link issue, Actions run, comment tiến độ, PR, người approve cho từng task | 100% task |
| [ ] | KPI | `pnpm kpi` so sánh L0 → L5 | Automation ≥85%, no-touch ≥80%, CI first-pass ≥80%, lead time <45 phút, revert <5% |
| [ ] | Cost control | Chi phí/task so với giờ công; `--max-turns` + `timeout-minutes` | < $2/task (quy đổi giá API, xem `scope-charter.md`) |
| [ ] | Quality control | Các lần AI Review chạy; số lỗi agent bắt được | Không PR nào tới người khi chưa có `VERDICT: PASS` |
| [ ] | Human approval | Screenshot branch protection, CODEOWNERS, PR approval | Agent có 0 quyền merge |
| [ ] | Governance hoạt động | 5 task escalation có `needs-human` + lý do; `exceptions.md` | Escalate đúng 100% |
| [ ] | Integrations | Repo, CI/CD, issue tracker, docs, **monitoring** (lỗi 5xx → issue tự tạo) | Có ít nhất 1 vòng lỗi → issue → PR |
| [ ] | Cải tiến liên tục | 2 weekly report + thay đổi rules/policy | ≥1 thay đổi mỗi tuần |
| [ ] | Case study | Chạy trơn tru / escalate đúng / thất bại → rule mới | 3 case |
| [ ] | Business impact | Giờ tiết kiệm/tháng × đơn giá − chi phí AI | Một con số tiền cụ thể |
| [ ] | Demo | Video 3–5 phút | |

## 6. Rủi ro và phương án dự phòng

| Rủi ro | Dấu hiệu | Phương án |
|---|---|---|
| L0–L4 trễ quá 08/12 | Chưa xong L2 vào CN 06/12 | Dùng buffer 08/12; L4 chỉ cần B-16 + 1 task nhỏ. Nếu vẫn trễ: smoke test 09/12 làm luôn bằng B-20, L5 lùi tối đa 1 ngày (11/12) |
| L0 bị "nhiễm" AI | Hạ tầng agent đã có sẵn trong repo | Làm B-01..B-03 với Claude Code + Copilot tắt; không mở chat AI; ghi rõ trong PR "AI usage: none" |
| AI Review dùng chung hạn mức gói Pro | Job `review` fail vì rate limit khi chạy nhiều task L5 | Chia batch nhỏ, chạy ngoài giờ bạn dùng Claude; tạm bỏ `review` khỏi required checks nếu kẹt |
| Debug Actions lâu | Smoke test chưa chạy được vào 09/12 | Chạy L5 bằng `agent-run.sh` local + multi-agent, vẫn mở PR thật; sửa Actions song song |
| Thiếu task | <15 task merged vào 15/12 | Cho agent đề xuất thêm issue nhỏ (test, docs, a11y) |
| Automation <85% | `pnpm kpi` ngày 14/12 | Review #1 tập trung vào nguyên nhân bạn phải sửa tay → thêm rule/skill |
| Chi phí vượt $2/task | Báo cáo tuần | Giảm `--max-turns`, chia nhỏ task |
