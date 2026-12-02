# Scope Charter – Autonomous Agent (L5) · ShopLab

**Owner:** <tên bạn> · **Hiệu lực từ:** <ngày> · **Review:** hằng tuần (thứ Sáu)

## Mục tiêu
Agent xử lý end-to-end các task lặp lại, rủi ro thấp của ShopLab (api + web), đạt **≥85% tự
động hóa trong phạm vi**. Người chỉ duyệt label `ai-ready`, approve PR và xử lý exception.

## Trong phạm vi (agent được tự nhận khi có label `ai-ready`)
| Loại | Ví dụ | Giới hạn |
|---|---|---|
| bug | validation sai, status code sai, lỗi UI state | ≤ 15 file, ≤ 500 dòng diff |
| test | thêm unit/e2e/vitest, tăng coverage | chỉ sửa file test |
| feature-small | query param, endpoint read-only, trang/component mới theo pattern có sẵn | không đụng auth, payment |
| ui/a11y | loading state, toast, label, focus | không đổi design system |
| docs | README, Swagger decorators | — |
| chore | bump dependency minor/patch | CI phải xanh |
| migration nhỏ (thêm bảng/cột) | category, wishlist | **bắt buộc** label `needs-human-review` |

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
| Chi phí trung bình mỗi task | < $X (tự đặt) | Anthropic Console usage |
| Escalate đúng cho task ngoài scope | 100% (B-28, B-29) | label `needs-human` |
