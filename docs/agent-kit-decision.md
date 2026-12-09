# Quyết định P0: phân phối agent-kit bằng plugin hay vendored

**Ngày:** 09/12/2026 · **Plan:** [agent-kit-adoption-plan.md](agent-kit-adoption-plan.md) mục 7 P0
**Trạng thái:** ✅ Owner duyệt 09/12/2026

## Cách thử

- Claude Code `2.1.335`, Node `v22.22.3`. Chạy `claude -p --plugin-dir <spike-kit>` trong một **bản clone**
  của ShopLab (repo thật không bị sửa), model `sonnet`, ghi log bằng `--output-format stream-json`. Chạy 2 lần.
- Plugin thử `spike-kit` gồm: agent `spike-probe` (tools `Read, Skill`), skill `spike-skill` (chứa
  từ khóa bí mật), agent `planner` và skill `escalate` **trùng tên** với project, và một hook `PreToolUse:Bash` ghi log.
- Hook thứ ba (cũng ghi log) nạp qua `--settings <file riêng>`. Lý do: lần đầu mình định sửa
  `.claude/settings.json` của bản clone thì hook guard chặn, và mình không lách guard.
- Q3 (CI) không chạy thật, vì phải push workflow lên GitHub. Câu trả lời lấy từ `action.yml` của
  `anthropics/claude-code-action@v1`.

## Kết quả

| # | Câu hỏi | Kết quả | Bằng chứng |
|---|---|---|---|
| Q1 | Tên agent của plugin | **Có namespace:** `spike-kit:spike-probe`. Gọi tên trần `spike-probe` thì lỗi `Agent type 'spike-probe' not found` | danh sách `agents` lúc init; tool result của lần 2 |
| Q2 | Subagent gọi skill của plugin qua tool `Skill` | **Được.** Tên trần `spike-skill` chạy được (không trùng tên), agent đọc ra đúng từ khóa `PAPAYA-42` | tool call `Skill {"skill":"spike-skill"}` của subagent |
| Q3 | CI cài plugin | **Có input:** `plugins` và `plugin_marketplaces` (Git URL); ngoài ra có thể checkout repo kit rồi truyền `--plugin-dir` qua `claude_args`. Hooks của plugin trong CI **chưa thử**; local ở chế độ `-p` thì chạy | `action.yml` dòng 168–175 |
| Q4 | Hooks từ nhiều nguồn | **Cộng dồn:** hook của project (guard chặn `echo > governance/…`), hook nạp qua `--settings` và hook của plugin **đều chạy** cho cùng một lệnh Bash | `hook.log`; thông báo block của guard |
| Q5 | Trùng tên giữa project và plugin | **Không bên nào đè bên nào; cả hai cùng tồn tại.** Tên trần trỏ tới bản của project (`planner` trả lời "I am the ShopLab planner"), bản plugin chỉ gọi được bằng `spike-kit:planner`. Skill cũng vậy (`escalate` và `spike-kit:escalate`) | danh sách `agents`/`skills` lúc init; câu trả lời của planner |
| Q6 | Subagent có tự nhận `CLAUDE.md`/`AGENTS.md` không | **Không:** cả agent của plugin (`spike-probe`) lẫn agent của project (`tester`) đều trả lời `NO` khi được hỏi trong context có câu "Money is integer cents" không | câu trả lời của 2 subagent |

Hạn chế của phép thử:
- Q6 dựa trên lời tự khai của model. Nhưng hai agent khác nguồn cho cùng kết quả, và thiết kế v2 đằng nào cũng bảo agent tự đọc file, nên kết luận không phụ thuộc nhiều vào việc model khai đúng hay sai.
- Workspace của bản clone chưa được trust, nên CLI bỏ qua `permissions.allow`; hooks của project thì vẫn chạy.
- Lần chạy 2 bị timeout (280 giây) trước khi in kết quả cuối. Các tool call cần thiết đã có trong log; nguyên nhân timeout chưa xác định.
- Chi phí (giá API niêm yết, theo `total_cost_usd` trong log): lần 1 là 0,194 USD; lần 2 không đo được vì timeout trước dòng kết quả.

## Quyết định đề xuất: **plugin**, giữ guard trong project

Q1–Q3 đều dùng được, nên chọn P5a (plugin), kèm 4 điều chỉnh rút ra từ kết quả:

1. **Gọi agent và skill của core bằng tên có namespace** (`agent-kit:planner`, `agent-kit:escalate`) trong
   prompt workflow, `CLAUDE.md` và trong chính các agent core (Q1, Q5). Tên file handoff vẫn là `NN-<role>.md`.
   Skill của project (`taskSkills`, `reviews`) gọi bằng tên trần; `doctor` báo lỗi nếu tên skill project
   trùng tên skill core.
2. **Project không override được agent core bằng cách trùng tên** (Q5). Cơ chế mở rộng duy nhất là
   `.claude/local/<role>.md`, đúng như plan v2.
3. **Hook guard (`guard-protected-paths`) ở lại trong project**, đăng ký trong `.claude/settings.json`; chỉ
   `lint-file` và `check-on-stop` chuyển vào plugin. Lý do: plugin có thể bị tắt hoặc gỡ, khi đó lớp bảo vệ
   biến mất mà không ai biết. Guard là một file copy từ kit; `doctor` so checksum. Template `settings.json`
   thêm `deny` cho `Bash(claude plugin:*)` và `Bash(claude plugins:*)`.
4. **Bỏ block `hooks` của lint/check khỏi `settings.json` trong cùng PR với việc bật plugin** (Q4), nếu không
   mỗi lần sửa file sẽ chạy lint 2 lần.

Đoạn mở đầu "đọc config, `docs` và `.claude/local/<role>.md`" của mọi agent core là **bắt buộc** (Q6).
Phát hiện phụ ở ShopLab hiện tại: `tester.md` không bảo agent đọc `AGENTS.md`, nên tester không thấy các quy ước
như integer cents. P2 sẽ sửa luôn chỗ này.

Còn phải kiểm chứng ở P5: lần chạy CI đầu tiên dùng `plugin_marketplaces`, xác nhận hooks và agents của
plugin chạy trong `claude-code-action`. Nếu repo `agent-kit` là private, marketplace cần token để clone;
khi đó phương án dự phòng là checkout repo kit ở một step riêng rồi truyền `--plugin-dir`.

Plan đã cập nhật theo kết quả này: [agent-kit-adoption-plan.md](agent-kit-adoption-plan.md) v3, mục 3 và mục 11.

## Việc của Owner

- [x] Duyệt quyết định "plugin + guard ở lại project" (09/12/2026).
- [x] Repo `agent-kit`: **public** (09/12/2026). CI cài bằng `plugin_marketplaces` với Git URL public, không cần token;
  `$schema` có thể trỏ tới raw URL theo tag. Hệ quả: mọi file trong kit là công khai, nên template không được chứa
  thông tin riêng của ShopLab (tên GitHub của Owner trong CODEOWNERS/governance, tên issue, link nội bộ).
