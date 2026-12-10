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
| 2 | 2026-12-08 | B-20 #30 → PR #42, B-21 #31 → PR #47, B-22 #32 → PR #49 (L5) | Agent L5 không chạy chuỗi subagent như prompt yêu cầu: B-20 không thấy subagent; B-22 (full output, run 48029477679) bỏ planner và tester, agent chính tự viết test, chỉ gọi reviewer (chạy nền) | **Đã kiểm chứng (1 run, B-22):** không phải thiếu tool (có `Task`, `Skill`, pnpm; lệnh test chạy thật). Bước nào có cổng chặn thì được làm (reviewer: `open-pr` và prompt yêu cầu `VERDICT: PASS`; test: DoD), bước nào chỉ là một vế trong câu "Orchestrate: planner -> …" thì bị bỏ. Mô tả subagent còn tự đặt điều kiện (`be-coder`: after planner; `tester`: after coders) | Mức 4 · `ai-agent.yml`: `--allowedTools` (PR #46); job `review` (`ci.yml`) kiểm tra handoff, nhưng là cổng LLM nên chưa ổn định (G-03); weekly review #1 cân nhắc bước shell `test -f .ai/runs/<N>/…`. Mức 1–2 · prompt bước 1 ghi rõ tối thiểu planner + tester + reviewer, chạy tuần tự ở foreground; handoff `.ai/runs/<issue>/NN-<role>.md` (`.ai/runs/README.md`); `open-pr` không mở PR khi thiếu handoff, PR phải có AC + bảng tester; `reviewer.md` coi thiếu handoff là `[major]`; `tester.md`, `CLAUDE.md`, `AGENTS.md` cập nhật | Chờ (PR #50): task L5 kế tiếp (B-24, sửa DTO API) phải có `.ai/runs/34/` với planner, be-coder, tester, security-reviewer, reviewer, và AI Review kiểm tra được |
| 3 | 2026-12-09 | agent-kit P1a-3 (`chore/agent-kit-doctor-sync`) | Owner review sau `VERDICT: PASS` vẫn thấy phần thừa: `isDir` kiểm tra trùng trước `loadConfig`, `\|\| print` không bao giờ đổi exit code, cùng một phép tính lặp ở 2 hàm, 1 test trùng AC9, nửa test AC10 trùng, header comment dài | Không rule nào bắt agent tự rà diff để cắt phần thừa; reviewer chỉ kiểm tra "readability" chung chung nên cho PASS | Mức 1 · `AGENTS.md` DoD mục 6 · `.claude/agents/reviewer.md`: mỗi phần thừa là `[major]` | Chờ: PR kế tiếp (P1b) reviewer phải tự nêu phần thừa, Owner không phải nhắc |
| 4 | 2026-12-09 | agent-kit P1a-3 (`chore/agent-kit-doctor-sync`), reviews 23–25 | Sau khi code đã đạt, reviewer FAIL thêm 3 vòng liên tiếp chỉ vì chữ trong `19-tester.md` (tên test cũ, rồi một số đếm `25 rows`); mỗi vòng tìm thêm một chi tiết mới nên vòng lặp không tự hội tụ | `reviewer.md` coi mọi sai lệch trong handoff là `[major]`, không phân biệt sai lệch che giấu thiếu test với sai lệch số đếm | Mức 1 · `.claude/agents/reviewer.md`: thiếu handoff, AC không có dòng tester, test được cite không tồn tại → `[major]`; số đếm/câu chữ cũ → `[nit]` | Chờ: run kế tiếp không có FAIL nào chỉ vì số đếm trong handoff |

<!--
Ví dụ cách ghi (KHÔNG phải evidence thật, xóa khi có mục thật):
| 1 | 2026-12-04 | B-08 #12 | Viết migration bằng tay, quên thêm `Category` vào `ENTITIES` nên e2e lỗi metadata | Skill `db-migration` không nhắc bước đăng ký entity | Mức 2 · `.claude/skills/db-migration/SKILL.md` thêm bước "add to ENTITIES" · abc1234 | B-15 #20: agent tự thêm `Wishlist` vào `ENTITIES` ✅ |
-->
