# KPI log

Mỗi task (mỗi PR) thêm **1 dòng** vào `kpi-log.csv`:

| Cột | Ý nghĩa |
|---|---|
| `area` | `api` / `web` / `fullstack` / `docs` / `chore` |
| `baseline_min` | Thời gian ước tính nếu làm thủ công. Ước theo task L0 cùng loại; với task L0 thì bằng `human_min` |
| `human_min` | Số phút **người** thực sự bỏ ra: prompt, review, sửa, approve |
| `agent_min` | Số phút agent chạy (thời gian Actions run hoặc phiên agent) |
| `cost_usd` | Chi phí AI của task (Anthropic Console / usage). Để 0 nếu không đo được |
| `ci_attempts` | Số lần CI chạy đến khi xanh (1 = first-pass) |
| `review_rounds` | Số vòng review của người |
| `human_code_edits` | `yes` nếu người phải tự sửa code |
| `escalated`, `merged`, `reverted` | `yes` / `no` |

Lệnh:
```bash
pnpm kpi                                   # bảng theo level
pnpm kpi -- --by-area                      # thêm bảng riêng cho api / web / fullstack
pnpm kpi -- --out evidence/L5/kpi-report.md
```

Công thức:
- **Automation %** = 1 − human_min / baseline_min
- **Time saving %** = 1 − (human_min + agent_min) / baseline_min
- **No-touch rate** = % PR merged mà người không phải sửa code

`kpi-log.sample.csv` là dữ liệu **giả**, chỉ để thử script
(`node scripts/kpi-report.mjs evidence/kpi/kpi-log.sample.csv`). **Không nộp file này làm evidence.**
