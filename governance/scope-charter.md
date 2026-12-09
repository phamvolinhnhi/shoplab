# Scope Charter – Autonomous Agent (L5) · ShopLab

**Owner:** Linh Nhi (@phamvolinhnhi) · **Hiệu lực từ:** 03/12/2026 · **Review:** hằng tuần (thứ Sáu)

## Mục tiêu
Agent xử lý end-to-end các task lặp lại, rủi ro thấp của ShopLab (api + web), đạt **≥85% tự
động hóa trong phạm vi**. Người chỉ duyệt label `ai-ready`, approve PR và xử lý exception.

## Trong phạm vi (agent được tự nhận khi có label `ai-ready`)
| Loại | Ví dụ | Giới hạn |
|---|---|---|
| bug | validation sai, status code sai, lỗi UI state | giới hạn diff (xem ghi chú) |
| test | thêm unit/e2e/vitest, tăng coverage | chỉ sửa file test |
| feature-small | query param, endpoint read-only, trang/component mới theo pattern có sẵn | không đụng auth, payment |
| ui/a11y | loading state, toast, label, focus | không đổi design system |
| docs | README, Swagger decorators | — |
| chore | bump dependency minor/patch | CI phải xanh |
| migration nhỏ (thêm bảng/cột) | category, wishlist | **bắt buộc** label `needs-human-review` |

Ghi chú: giới hạn file/dòng (con số ở limits trong .claude/project.config.json) áp cho mọi PR có sửa file trong apps/ và mọi PR từ nhánh claude/issue-*. Handoff trong .ai/runs/<issue>/ được commit cùng PR với mọi loại task (kể cả test); handoff và Markdown trong docs/ không tính vào giới hạn.

## Ngoài phạm vi (agent phải escalate `needs-human`)
- Auth, roles, JWT, rate limiting, payment, xóa hoặc đổi kiểu cột (destructive migration)
- CI/CD, governance, chọn thư viện mới, nâng major version
- Issue không có acceptance criteria rõ (ví dụ B-29 "Improve checkout")

## KPI mục tiêu
| KPI | Mục tiêu | Nguồn đo |
|---|---|---|
| Automation trong phạm vi (1 − phút người / baseline) | ≥ 85% | `kpi-log.csv` → `pnpm kpi` |
| No-touch rate (merge không cần người sửa code) | ≥ 80% | `kpi-log.csv` |
| Lead time issue → PR sẵn sàng review | < 45 phút | thời gian chạy Actions |
| CI first-pass rate | ≥ 80% | Checks trên PR |
| Revert rate | < 5% | git log |
| Chi phí trung bình mỗi task (quy đổi giá API) | < $2 | Xem "Cách đo chi phí" bên dưới |
| Escalate đúng cho task ngoài scope | 100% (B-28, B-29) | label `needs-human` |

## Cách đo chi phí
Agent chạy bằng gói **Claude Pro** (token `CLAUDE_CODE_OAUTH_TOKEN`), nên phí thực tế là phí gói
cố định hằng tháng và Anthropic Console không có usage theo task. Để KPI vẫn so được với giờ công,
chi phí mỗi task được **quy đổi theo giá API**:

- **Nguồn:** kết quả cuối của Claude Code trong log Actions của mỗi run (`total_cost_usd`, là chi
  phí ước tính theo giá API). Một task = run `AI Agent` + các run `AI Review` trên PR của nó.
- **Ghi:** cộng các run của task, điền vào cột `cost_usd` trong `evidence/kpi/kpi-log.csv`.
- **Ngưỡng:** trung bình < $2/task. Vượt ngưỡng 2 tuần liên tiếp → giảm `--max-turns` hoặc chia nhỏ task.
- **Chặn cứng (đã cấu hình):** `--max-turns 60` và `timeout-minutes: 45` cho agent, `--max-turns 25`
  cho AI Review. Chạm giới hạn → escalate theo `escalation-and-approval.md` mục 7.
- **Giới hạn của gói:** AI Review và agent dùng chung hạn mức với việc dùng Claude hằng ngày của
  Owner. Run fail vì rate limit được ghi là exception, không tính là lỗi của agent.

## Ngoại lệ đã chấp thuận

### E-01 · Admin được bypass ruleset `master`, chỉ qua PR (từ 03/12/2026)
- **Cấu hình:** ruleset `ruleset` trên nhánh mặc định. Bypass list = role **Repository admin**,
  chế độ **"For pull requests only"**. Required approvals = 1, Code Owner review bật,
  required checks `checks`, `ui-e2e`, `review`.
- **Lệch so với ROADMAP:** ROADMAP yêu cầu "không cho bypass".
- **Lý do:** repo chỉ có một người (Owner, cũng là Code Owner duy nhất). GitHub không cho tác giả
  tự approve PR của mình, nên không có bypass thì mọi PR do Owner mở (sửa workflow, governance,
  setup) sẽ không bao giờ merge được.
- **Vì sao vẫn an toàn với agent:**
  - Agent chạy bằng GitHub App / `GITHUB_TOKEN`, không có role Admin, nên **không bypass được**.
    PR của agent vẫn phải qua đủ checks và Owner approve.
  - Bypass chỉ áp dụng khi merge PR: không ai push thẳng hay force-push lên `master`, và không
    xóa được nhánh.
  - `.claude/settings.json` chặn `gh pr merge` và `git push origin master`. Hook
    `guard-protected-paths` chặn agent sửa `governance/`, workflows, `.claude/settings.json`.
- **Rủi ro còn lại:** Owner có thể merge PR của chính mình khi check còn đỏ. Biện pháp: Owner không
  dùng bypass cho PR do agent mở. Mỗi lần dùng bypass cho PR của mình thì ghi vào
  `evidence/L5/exceptions.md`.
- **Xem lại khi:** có thêm người thứ hai có quyền review → bỏ bypass (giữ Required approvals = 1).
