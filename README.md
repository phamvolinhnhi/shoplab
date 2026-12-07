# ShopLab

Web app thương mại điện tử mini, dùng làm **project thực hành đi qua L0 → L5** của
*AI Adoption & AI Developer Maturity Framework*, kèm evidence cho từng level.

## Tech stack

| Phần | Công nghệ |
|---|---|
| Monorepo | pnpm workspaces (`apps/api`, `apps/web`) |
| Backend | NestJS 11, TypeORM 0.3, PostgreSQL 16, JWT auth, Swagger (`/docs`) |
| Frontend | React 19, Vite 6, TypeScript, TanStack Query 5, React Router 7, Tailwind CSS 4 |
| Test | Jest + Supertest (API unit + e2e), Vitest + Testing Library (web), Playwright (E2E UI) |
| CI/CD | GitHub Actions (CI, AI Review, autonomous AI Agent), Docker Compose |

## Tính năng hiện có
Đăng ký/đăng nhập · danh sách và chi tiết sản phẩm · giỏ hàng · checkout → đơn hàng · lịch sử đơn.

Các tính năng còn thiếu (search, sort, category, review, admin, payment…) và **2 bug cài sẵn**
nằm trong `backlog/backlog.md`, đã chia theo level.

## Chạy local

```bash
docker compose up -d                       # Postgres :5432
cp apps/api/.env.example apps/api/.env
pnpm install
pnpm db:migrate && pnpm db:seed            # 6 sản phẩm + admin@shoplab.dev / admin123
pnpm dev                                   # API :3000 (docs: /docs), Web :5173
```

## Kiểm tra

```bash
pnpm lint && pnpm typecheck && pnpm test   # unit tests api + web
# API e2e cần DB riêng có chữ "test" trong tên:
createdb -h localhost -U shoplab shoplab_test
cd apps/api && DATABASE_URL=postgresql://shoplab:shoplab@localhost:5432/shoplab_test pnpm db:migrate && \
  DATABASE_URL=postgresql://shoplab:shoplab@localhost:5432/shoplab_test pnpm test:e2e
# UI E2E (API đang chạy):
cd apps/web && npx playwright install chromium && pnpm test:e2e
```

## Cấu trúc AI và evidence

| Đường dẫn | Level | Vai trò |
|---|---|---|
| `ROADMAP.md` | Tất cả | Lộ trình và evidence checklist |
| `backlog/backlog.md` | Tất cả | 29 task chia theo level |
| `evidence/` | Tất cả | Checklist theo level, KPI log, template |
| `AGENTS.md`, `apps/*/AGENTS.md`, `CLAUDE.md` | L2+ | Rules và context cho agent |
| `.claude/skills/` | L2+ | `add-api-endpoint`, `add-page`, `db-migration`, `write-tests` |
| `.claude/agents/` | L4+ | planner, be-coder, fe-coder, tester, security-reviewer, reviewer |
| `.claude/settings.json` | L5 | Permission allow/deny |
| `.github/workflows/` | L3–L5 | `ci.yml` (gồm job AI review), `ai-agent.yml` |
| `governance/` | L5 | Scope, permission matrix, escalation và approval |
| `scripts/` | Tất cả | `create-issues.sh`, `collect-evidence.sh`, `kpi-report.mjs` |

Bắt đầu: push lên GitHub → `scripts/create-issues.sh` → làm theo `ROADMAP.md`.
