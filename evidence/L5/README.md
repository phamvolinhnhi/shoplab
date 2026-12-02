# L5 – AI Employee / Autonomous Engineering · Evidence

Khớp với cột Evidence: *end-to-end delivery, audit trail, KPI, cost/quality control,
human approval ở checkpoint quan trọng*.

### Governance
- [ ] `governance/scope-charter.md`, `permission-matrix.md`, `escalation-and-approval.md` đã điền và commit
- [ ] Screenshot branch protection (required review + CI) và CODEOWNERS

### End-to-end delivery & audit trail
- [ ] `scripts/collect-evidence.sh L5` → `delivery-log.md` (≥20 issue → PR do agent tạo)
- [ ] Mỗi dòng gồm link issue, PR, Actions run, người approve, thời gian
- [ ] `exceptions.md`: các lần escalate và cách xử lý

### KPI, cost, quality
- [ ] `pnpm kpi` → dán bảng so sánh L0…L5
- [ ] % tự động hóa trong phạm vi ≥85%
- [ ] Chi phí mỗi task (lấy từ Anthropic Console / usage) so với chi phí giờ công

### Case studies (`evidence/templates/case-study.md`)
- [ ] Case 1: task chạy trơn tru end-to-end
- [ ] Case 2: agent escalate đúng (B-28 rate limit / B-29 issue mơ hồ)
- [ ] Case 3: thất bại → rule hoặc policy mới

### Business impact
- [ ] Số giờ tiết kiệm/tháng, backlog giảm, thời gian được giải phóng dùng cho việc gì
- [ ] Video demo 3–5 phút: label issue → agent → PR → CI → approve → report
