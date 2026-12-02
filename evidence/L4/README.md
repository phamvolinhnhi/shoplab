# L4 – Multi-Agent AI Developer · Evidence

- [ ] `orchestration.md`: sơ đồ planner → be-coder / fe-coder → tester → security-reviewer → reviewer, input/output từng agent, quality gate, escalation
- [ ] Config: `.claude/agents/*.md`, `.github/workflows/ai-review.yml` (commit links)
- [ ] PR B-16 → B-19: <links> kèm log handoff (plan, diff summary, test table, `VERDICT`)
- [ ] Observability: link các lần chạy GitHub Actions của AI Review, số lỗi reviewer/security-reviewer bắt được
- [ ] Human approval: ảnh chụp PR approval sau `VERDICT: PASS`
- [ ] Measurable results (`pnpm kpi`): CI first-pass rate, số vòng review so với L2/L3

**Điều kiện lên L5:** agent vận hành end-to-end trong phạm vi rõ ràng, rất ít cần can thiệp.
