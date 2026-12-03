# Kế hoạch đạt L5 trong 3 tuần · ShopLab

**Mục tiêu:** đạt L5 trước **21/12/2026**.

**Chiến lược:** làm nhanh L1–L4, chỉ đủ evidence để chuyển level, và dồn thời gian cho L5.

**Cách đọc file:** bổ sung cho [ROADMAP.md](../ROADMAP.md). ROADMAP nói mỗi level cần gì; file này nói làm gì, ai làm, ngày nào.

## Trạng thái (cập nhật 03/12/2026)

**Tiến độ:** 1/7 việc khởi động xong; 0.2, 0.3 và 0.7 nằm trong PR #1, xong khi merge. **Chậm khoảng 2 ngày** so với lịch: L0 (B-01) chưa bắt đầu, `kpi-log.csv` còn trống.

| Hạng mục | Trạng thái | Ghi chú |
|---|---|---|
| Git + GitHub remote | ✅ Xong | `origin` = `phamvolinhnhi/shoplab` |
| Tên nhánh | 🟡 Chờ merge PR #1 | Quyết định: **giữ `master`**. Mọi file (kể cả `ci.yml`, `.claude/settings.json`, `governance/permission-matrix.md`) đã đổi trong PR #1 |
| Plan, hooks, KPI script, `rules-changelog.md` | 🟡 Chờ merge PR #1 | Đã commit trên nhánh `chore/ai-maturity-plan-kpi-hooks`. Khối `hooks` đã có trong `.claude/settings.json` |
| `.vscode/` | ⚠️ Untracked | Chỉ có `{}`, cố ý không commit |
| CODEOWNERS | 🟡 Chờ merge PR #1 | Đã đổi thành `@phamvolinhnhi`, GitHub báo 0 lỗi. Có hiệu lực khi PR #1 vào `master` |
| `scope-charter.md` | ❌ Chưa | Còn `<tên bạn>`, `<ngày>`, `$X` |
| `gh` | ✅ Xong | Đã cài và `gh auth login` |
| Labels | 🟡 Một phần | Đã tạo `ai-ready`, `needs-human`, `needs-human-review`, `level:L5`. `create-issues.sh` sẽ tạo nốt (và ghi đè màu/mô tả bằng `--force`) |
| Issues | ❌ Chưa | 0 issue: chưa chạy `create-issues.sh` |
| Secret `CLAUDE_CODE_OAUTH_TOKEN` + Claude GitHub App | ✅ Xong | Dùng gói Claude Pro thay cho `ANTHROPIC_API_KEY`. AI Review chỉ chạy thật sau khi PR #1 merge (action từ chối chạy workflow khác với bản trên `master`) |
| Branch protection | ⛔ Bị chặn | Repo private trên GitHub Free: API trả về "Upgrade to GitHub Pro or make this repository public". Cần chọn: public repo, GitHub Pro, hoặc ghi nhận rủi ro (xem bước 0.6) |
| L0: B-01..B-03 | ❌ Chưa | `kpi-log.csv` trống |
| `evidence/kpi/README.md` | ❌ Chưa | Agent không được sửa: bạn thêm 1 dòng "baseline giờ tự tính từ L0, cột `baseline_min` chỉ là dự phòng" |

## 1. Giả định và đánh đổi

| | |
|---|---|
| Thời gian của bạn | Khoảng **65–70 giờ** trong 3 tuần: tuần 1 khoảng 30h (gần full-time), tuần 2 khoảng 20h, tuần 3 khoảng 15h |
| Bắt đầu / kết thúc | Thứ Ba 01/12/2026 → Thứ Hai 21/12/2026 |
| L1–L4 | Mỗi level **2 PR** + evidence tối thiểu (thay cho 4 PR như ROADMAP) |
| L5 chạy thật | **Khoảng 12 ngày (10/12 → 21/12), ≥20 task, 2 lần review hằng tuần.** ROADMAP ghi ≥3 tuần, nên đây là điểm lệch duy nhất so với ROADMAP. Bù lại bằng số task và audit trail đầy đủ |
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

### Tuần 1 (01/12 → 07/12): L0 → L4 (~30h)

| | Ngày | Việc | Ai | Kết quả |
|---|---|---|---|---|
| [x] | T3 01/12 | **Khởi động 0.1:** `git init`, push lên GitHub (`phamvolinhnhi/shoplab`, commit `72de892`) | 🧑 | Có repo |
| [ ] | T3 01/12 | **Khởi động 0.2:** dùng `master` làm nhánh chính. Claude đã sửa 4 file; bạn sửa `ci.yml`, `.claude/settings.json`, `governance/permission-matrix.md` | 🧑 + 🤖 | Workflow và branch protection trỏ đúng nhánh |
| [ ] | T3 01/12 | **Khởi động 0.3:** sửa CODEOWNERS (`@your-github-username` → `@phamvolinhnhi`). Đã sửa trong PR #1 | 🧑 | Có người duyệt bắt buộc thật |
| [ ] | T3 01/12 | **Khởi động 0.4:** điền `scope-charter.md` (tên, ngày, `$X`) | 🧑 | Governance có hiệu lực |
| [ ] | T3 01/12 | **Khởi động 0.5:** cài `gh`, `gh auth login`, chạy `create-issues.sh` | 🧑 | 29 issue + labels |
| [ ] | T3 01/12 | **Khởi động 0.6:** bật branch protection. ⛔ GitHub Free không cho với repo private: chuyển repo sang public hoặc nâng GitHub Pro | 🧑 | Screenshot làm evidence L5 |
| [ ] | T3 01/12 | **Khởi động 0.7:** commit `docs/ai-maturity-plan.md` (đang untracked) | 🧑 | Plan nằm trong repo |
| [ ] | T3 01/12 | **L0:** bắt đầu B-01 (tắt AI) | 🧑 | |
| [ ] | T4 02/12 | **L0:** B-02, B-03. Ghi 3 dòng KPI | 🧑 | Baseline xong |
| [ ] | T5 03/12 | **L1:** B-04, B-05 bằng chat web + ≥5 prompt | 🧑 | Evidence L1 |
| [ ] | T6 04/12 | **L2:** dán hooks; B-08, B-10 bằng Claude Code; ≥3 mục changelog; viết 1 skill | 🧑 + 🤖 | Evidence L2 |
| [ ] | T7 05/12 | **L3:** B-12, B-13, mỗi task chạy bằng 1 lệnh `scripts/agent-run.sh` | 🧑 + 🤖 | Evidence L3 |
| [ ] | CN 06/12 | **L4:** B-16 (có security-reviewer), B-18 bằng multi-agent | 🧑 + 🤖 | Evidence L4 |
| [ ] | T2 07/12 | **Buffer:** hoàn thiện evidence L0–L4, chạy `pnpm kpi` lần đầu | 🧑 + 🤖 | L0–L4 đóng |

**Việc Claude làm song song trong tuần 1** (xong trước ngày cần dùng):

| | Hạn | Việc | Ai |
|---|---|---|---|
| [x] | 01/12 | `.gitignore`: transcript lưu vào `evidence/L3/logs/` (hiện `logs/` bị ignore) | 🤖 |
| [x] | 02/12 | `kpi-report.mjs`: baseline = median thời gian L0 cùng `area` + `task_type` | 🤖 |
| [x] | 03/12 | `evidence/L2/rules-changelog.md` + 3 hooks trong `.claude/hooks/` (lint, typecheck, chặn path); bạn còn phải dán khối `hooks` vào `.claude/settings.json` (xem `.claude/hooks/README.md`) | 🤖 + ✍️ |
| [ ] | 04/12 | `scripts/agent-run.sh` + `evidence/L3/workflow.md` | 🤖 |
| [ ] | 05/12 | Handoff ra file `.ai/runs/<issue>/NN-<role>.md` + `evidence/L4/orchestration.md` | 🤖 |
| [ ] | 06/12 | Nháp `ai-review.yml`: job fail khi `VERDICT: FAIL` | ✍️ |
| [ ] | 07/12 | Nháp `ai-agent.yml` 2 pha + khởi động API/seed DB cho Playwright; weekly report workflow; monitoring | ✍️ |
| [ ] | 07/12 | `scripts/kpi-from-github.mjs` (KPI tự động, bạn chỉ điền `human_min`) | 🤖 |

### Tuần 2 (08/12 → 14/12): dựng và chạy L5 (~20h)

| | Ngày | Việc | Ai | Kết quả |
|---|---|---|---|---|
| [ ] | T3 08/12 | Dán các workflow; thêm secret `CLAUDE_CODE_OAUTH_TOKEN`; đặt `AI Review` thành required check | 🧑 | Hệ thống L5 bật |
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
| [ ] | Cost control | Chi phí/task so với giờ công; `--max-turns` + `timeout-minutes` | < `$X` |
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
| L0–L4 trễ quá 07/12 | Chưa xong L4 vào CN 06/12 | Dùng ngày buffer 07/12; L4 chỉ cần B-16 + 1 task nhỏ |
| Debug Actions lâu | Smoke test chưa chạy được vào 09/12 | Chạy L5 bằng `agent-run.sh` local + multi-agent, vẫn mở PR thật; sửa Actions song song |
| Thiếu task | <15 task merged vào 15/12 | Cho agent đề xuất thêm issue nhỏ (test, docs, a11y) |
| Automation <85% | `pnpm kpi` ngày 14/12 | Review #1 tập trung vào nguyên nhân bạn phải sửa tay → thêm rule/skill |
| Chi phí vượt `$X` | Báo cáo tuần | Giảm `--max-turns`, chia nhỏ task |
