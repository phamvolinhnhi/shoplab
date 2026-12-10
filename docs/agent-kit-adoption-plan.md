# Plan: tách config agent thành bộ dùng lại được (agent-kit) · v3.1

**Trạng thái:** P0 xong, Owner đã duyệt "plugin + guard ở lại project" và repo `agent-kit` **public** (09/12/2026,
[agent-kit-decision.md](agent-kit-decision.md)); P1a-1, P1a-2 và P1a-3 xong (schema rút gọn, mục 4; `doctor` kiểm tra nội dung repo và so với `settings.json`, workflow, CODEOWNERS, mục 6); P1b xong (hook đọc config, guard và `lib.mjs` chuyển vào `.claude/agent-kit/`, guard fail closed kèm `|| exit 2`, kit và `settings.local.json` thuộc `protectedPaths` + `deny`); P2 trở đi chưa bắt đầu
**Cập nhật:** 09/12/2026 · **Branch gốc:** `master` · Lịch sử thay đổi: mục 11

## 1. Mục tiêu và tiêu chí hoàn thành

Mục tiêu: đổi sang project khác (stack, domain, số app khác) mà **không sửa core**. Mỗi project chỉ
điền một nhóm file nhỏ, đã liệt kê sẵn (mục 5), và có `doctor` báo ngay chỗ thiếu hoặc lệch.

- **AC1** Core (agents, process skills, hooks, doctor) không giả định stack, ngôn ngữ, số app, tên branch
  hay domain. Kiểm bằng `kit-neutral.test.mjs`.
- **AC2** Hooks và `doctor` chạy đúng với **3 config mẫu khác hình dạng** ngay từ P1a: ShopLab (pnpm
  monorepo, 2 app TS), app Python đơn lẻ ở `path: "."`, repo 3 app.
- **AC3** Đổi project: **3 file bắt buộc phải viết** (config, `settings.json`, phần Project của `AGENTS.md`).
  Thêm 5 file chỉ cần điền placeholder nếu chạy agent tự động (3 file governance) hoặc chạy trong CI (2 workflow).
  `doctor` báo mọi chỗ thiếu, còn placeholder hoặc lệch, mỗi lỗi kèm cách sửa.
- **AC4** ShopLab chạy bằng kit mà không đổi hành vi: `pnpm lint/typecheck/test` pass; một issue L5 thật
  chạy hết flow, có đủ handoff trong `.ai/runs/<N>/` và `VERDICT`.
- **AC5** Pilot trên project thứ 2 khác domain: 0 thay đổi trong core.
- **AC6** Mỗi PR theo đúng giới hạn diff trong `AGENTS.md`: PR có sửa file trong `apps/` hoặc từ nhánh
  `claude/issue-*` phải nằm trong `limits` của `.claude/project.config.json` (không tính `.ai/runs/` và
  Markdown trong `docs/`). PR của kit không đụng `apps/` thì không bị chặn, reviewer chỉ ghi chú cỡ diff;
  vẫn nên tách phase lớn để dễ review.

Giả định v1 của kit: Git + GitHub + `gh`; trên máy chạy agent và CI có Node ≥ 20 (hooks và doctor viết bằng
Node, không dùng npm package). Chưa hỗ trợ Windows (doctor không tìm lệnh theo `PATHEXT`). GitLab hay hooks viết bằng ngôn ngữ khác thì làm sau, khi có project thật cần.

## 2. Nguyên tắc thiết kế

1. **Config là nguồn sự thật duy nhất; các file khác được kiểm tra, không được sinh ra.** Những chỗ bắt buộc
   phải lặp lại (`permissions` trong `settings.json`, `--allowedTools` trong workflow, CODEOWNERS) do
   `doctor` so với config và in ra phần cần dán.
2. **Core nói về vai trò, không nói về stack.** Đơn vị là **app** (một thư mục, có các lệnh check).
   Chỉ có một agent `coder`, được gọi riêng cho từng app.
3. **Mở rộng bằng khai báo, không sửa core:** `reviews` (path prefix → skill + verdict) và
   `.claude/local/<role>.md` (luật bổ sung cho một agent). Chọn skill cho task thì dựa vào `description` của skill. P0-Q5 cho thấy trùng tên **không** override
   được agent core, nên đây là cách mở rộng duy nhất.
4. **Bảo vệ thì fail closed và không phụ thuộc plugin.** Guard và config là file trong repo; guard có
   danh sách tối thiểu viết cứng, và chặn mọi thứ khi config thiếu hoặc hỏng.
5. **Config chỉ chứa thứ có người đọc.** Mỗi field phải được một hook, `doctor` hoặc agent đọc, và không trùng với
   thông tin đã có trong `AGENTS.md`, governance hay `description` của skill (Owner chốt 09/12, mục 11).
6. **Không thêm dependency.** Path so theo prefix (không glob); config được kiểm tra bằng validator viết tay;
   JSON Schema chỉ để editor gợi ý.

## 3. Kiến trúc

Kết quả P0: phân phối bằng **plugin**. Riêng những gì phải chạy được khi không có Claude (test, CI) hoặc
không được phép bị tắt thì **copy vào repo**.

| Phần | Gồm | Nằm ở | Khi đổi project |
|---|---|---|---|
| **Core trong plugin** | agents `planner`, `coder`, `tester`, `security-reviewer`, `reviewer`; skills `escalate`, `open-pr`, `fix-bug`, `write-tests`, `systematic-debugging`, `verification-before-completion`; hooks `lint-file`, `check-on-stop` | repo `agent-kit`, cài qua marketplace (pin theo tag) | giữ nguyên |
| **Core copy vào repo** | `guard-protected-paths.mjs`, `lib.mjs`, `config.mjs`, `doctor.mjs`, `project.config.schema.json`, `VERSION` | `.claude/agent-kit/` (copy từ tag của kit, không sửa tại chỗ) | copy lại khi nâng version |
| **Stack** | skills theo stack (`add-api-endpoint`, `add-page`, `db-migration`, `bump-deps`, `web-design-guidelines`, `frontend-design`), `<app>/AGENTS.md` | repo project (tách thành stack pack khi có project thứ 2 cùng stack) | thay |
| **Văn phong trả lời (tuỳ chọn)** | ví dụ skill `caveman` (Apache-2.0) cho chat ngắn, đỡ tốn token | project tự cài (ShopLab: `.agents/skills/caveman`, khoá trong `skills-lock.json`) | không thuộc kit: văn phong là lựa chọn của project. Chỉ cài skill thật sự dùng, vì mỗi skill thêm mô tả vào context của mọi session. `docs/ADOPTING.md` (P5) nhắc tới như tuỳ chọn |
| **Domain** | review skills (`checkout-review`), quy ước (tiền cents), governance, backlog, evidence/KPI | repo project | viết mới |

Lý do có phần copy vào repo:
- Guard nằm trong plugin thì tắt plugin là mất bảo vệ.
- `doctor` phải chạy được trong `pnpm test` và CI, mà đường dẫn cài plugin trên mỗi máy khác nhau.

Quy ước gọi tên (từ P0-Q1/Q2/Q5):
- **Skill** luôn gọi bằng tên trần. Tên trần dùng được cho skill của plugin khi không trùng tên, và `doctor`
  cấm skill của project trùng tên với skill core.
- **Agent** của plugin bắt buộc có namespace (`agent-kit:planner`). Agent core không gọi agent khác; chỉ có
  orchestrator (prompt trong workflow, `CLAUDE.md`) gọi, nên tên có namespace chỉ xuất hiện ở phía project.
- File handoff vẫn đặt tên `NN-<role>.md`.

Mọi agent core bắt đầu bằng cùng một đoạn mở đầu. Đoạn này **bắt buộc**, vì P0-Q6 cho thấy subagent không tự nhận `AGENTS.md`:
> Read `.claude/project.config.json`, every file in its `docs` and in `docs` of the apps you work on, and
> `.claude/local/<your role>.md` if it exists. They are project rules; where they conflict with this file, ask or escalate.

## 4. Config (schema v1)

ShopLab, đặt tại `.claude/project.config.json` (protected). Đây là trạng thái đích sau P1b; bản hiện tại chưa có
`.claude/agent-kit/` trong `protectedPaths` (quyết định D3 của P1a):

```json
{
  "$schema": "./agent-kit/project.config.schema.json",
  "schemaVersion": 1,
  "baseBranch": "master",
  "docs": ["AGENTS.md", "governance/scope-charter.md"],
  "limits": { "maxFiles": 15, "maxLines": 500 },
  "apps": [
    {
      "name": "api", "path": "apps/api", "docs": ["apps/api/AGENTS.md"],
      "sources": { "dirs": ["src/", "test/"], "exts": [".ts"] },
      "checks": {
        "lintFile":  ["node_modules/.bin/eslint", "--no-warn-ignored", "{file}"],
        "lint":      ["pnpm", "--filter", "api", "lint"],
        "typecheck": ["pnpm", "--filter", "api", "typecheck"],
        "test":      ["pnpm", "--filter", "api", "test"]
      }
    },
    {
      "name": "web", "path": "apps/web", "docs": ["apps/web/AGENTS.md"],
      "sources": { "dirs": ["src/", "e2e/"], "exts": [".ts", ".tsx"] },
      "checks": {
        "lintFile":  ["node_modules/.bin/eslint", "--no-warn-ignored", "{file}"],
        "lint":      ["pnpm", "--filter", "web", "lint"],
        "typecheck": ["pnpm", "--filter", "web", "typecheck"],
        "test":      ["pnpm", "--filter", "web", "test"]
      }
    }
  ],
  "fullCheck": [["pnpm", "lint"], ["pnpm", "typecheck"], ["pnpm", "test"]],
  "protectedPaths": [".github/workflows", "governance/", ".claude/settings.json",
                     ".claude/project.config.json", ".claude/agent-kit/", "evidence/kpi/",
                     "apps/api/src/database/migrations/", ".env"],
  "reviews": [
    { "skill": "checkout-review", "verdict": "CHECKOUT",
      "paths": ["apps/api/src/cart/", "apps/api/src/orders/", "apps/web/src/pages/CartPage", "apps/web/src/pages/OrdersPage"] },
    { "skill": "web-design-guidelines", "paths": ["apps/web/src/"] }
  ],
  "securityPaths": ["apps/api/src/auth/", "apps/api/src/database/migrations/"]
}
```

Fixture thứ hai (cũng là ví dụ trong `ADOPTING.md`): app Python đơn lẻ, domain đặt lịch:

```json
{
  "schemaVersion": 1, "baseBranch": "main",
  "docs": ["AGENTS.md"], "limits": { "maxFiles": 10, "maxLines": 400 },
  "apps": [{ "name": "app", "path": ".",
    "sources": { "dirs": ["src/", "tests/"], "exts": [".py"] },
    "checks": { "lintFile": ["ruff", "check", "{file}"], "typecheck": ["mypy", "src"], "test": ["pytest", "-q"] } }],
  "fullCheck": [["ruff", "check", "."], ["mypy", "src"], ["pytest", "-q"]],
  "protectedPaths": [".github/workflows", "governance/", ".claude/settings.json", ".claude/project.config.json",
                     ".claude/agent-kit/", "migrations/", ".env"],
  "reviews": [{ "skill": "booking-review", "verdict": "BOOKING", "paths": ["src/booking/"] }],
  "securityPaths": ["src/auth/"]
}
```

Field nào đọc ở đâu:

| Field | Ai đọc |
|---|---|
| `$schema` | editor (gợi ý khi gõ) |
| `baseBranch` | reviewer, open-pr |
| `docs`, `apps[].docs` | mọi agent khi bắt đầu; `doctor` kiểm tra tồn tại |
| `limits.maxFiles`, `limits.maxLines` | planner, reviewer |
| `apps[].name`, `apps[].path` | coder (gọi theo app), hooks |
| `apps[].sources` | lint hook, check-on-stop (file nào thuộc app nào) |
| `apps[].checks`, `fullCheck` | hooks, coder, tester, reviewer; `doctor` suy ra `allow` |
| `protectedPaths` | guard, `doctor` |
| `reviews` | planner, reviewer (chọn checklist theo path, kết quả cố định) |
| `securityPaths` | planner (bật `security-review` theo path) |

Không đưa vào config (đã có chỗ khác): quy ước test và lệnh e2e (`## Tests` và Commands trong `<app>/AGENTS.md`),
phạm vi và label escalation (governance, `AGENTS.md`), chọn skill theo loại task (`description` của skill),
quy trình planner/tester/reviewer và `.ai/runs/`, giới hạn 3 lần sửa/3 lần chặn khi stop (hằng số của kit).

Quy tắc của schema:
- `checks.*` là mảng `[cmd, ...args]`, chạy bằng `execFileSync` (không qua shell), với `cwd` là `app.path`;
  `{file}` là path tính từ `app.path`. Thiếu key nào thì bỏ qua check đó.
- App có `checks.lintFile` hoặc `checks.typecheck` thì bắt buộc có `sources`. `{file}` phải là một phần tử riêng của mảng.
- Field lạ (kể cả các field đã bỏ ở v3.1) bị báo lỗi, để config kiểu cũ fail rõ ràng thay vì bị đọc một nửa.
- `paths` là prefix tính từ gốc repo; `path: "."` hợp lệ.
- Bản rút gọn này vẫn là `schemaVersion: 1` vì chưa phát hành. Từ khi phát hành: thêm trường mới chỉ cần tăng bản minor của kit. Đổi tên hoặc xóa trường thì tăng `schemaVersion`, và `doctor` in hướng dẫn nâng cấp.

## 5. Phạm vi sửa khi đổi project

| File | Khi nào | Ai | Ghi chú |
|---|---|---|---|
| `.claude/project.config.json` | luôn | Owner | copy template; editor gợi ý theo schema |
| `.claude/settings.json` | luôn | Owner | dán phần `doctor --print settings` suy ra từ config (`deny`, `allow` cho lệnh check, hook guard, plugin); quyền bổ sung khác Owner tự giữ |
| `AGENTS.md`, phần `## Project` | luôn | Owner/agent | phần `## Core rules` copy nguyên |
| `governance/` (3 file) | chạy agent tự động | Owner | template, chỉ điền `<...>` |
| `.github/workflows/` (2 file) | chạy agent trong CI | Owner | template; chỉ sửa khối `# PROJECT: setup`; `--allowedTools` lấy từ `doctor --print allowed-tools` |
| `.claude/agent-kit/` | luôn | Owner | **copy** từ tag của kit, không sửa |
| `<app>/AGENTS.md` (`## Tests`, Commands, `## Security`) | **luôn** | Owner/agent | thay cho các field test/e2e đã bỏ khỏi config |
| review skill của domain | nên có | Owner/agent | 1–2 checklist, kết thúc bằng `<VERDICT>: PASS\|FAIL` |
| skill theo stack | tùy | | dùng lại nếu cùng stack |
| `.claude/local/<role>.md` | tùy | Owner | luật bổ sung cho một agent |

## 6. `doctor`

`node .claude/agent-kit/doctor.mjs [--print settings|allowed-tools|codeowners]`. Chạy trong lệnh test của
project và trong CI. Mỗi lỗi in ra **file, chỗ sai, cách sửa**.

| Kiểm tra | Mức |
|---|---|
| Config đúng schema, `schemaVersion` được hỗ trợ | error |
| `VERSION` đọc được (`version: X.Y.Z`, `coreSkills`; `0.1.0` = chưa phát hành) | error (P1a-2) |
| `apps[].path`, `docs`, `apps[].docs`, `securityPaths` tồn tại | error (P1a-2) |
| Executable của `checks` và `fullCheck` tìm thấy được, chỉ tìm không chạy (có thể chưa có trước khi cài dependency) | warning (P1a-2) |
| Skill trong `reviews[].skill` có trong `.claude/skills/` và không phải skill core (danh sách tên skill core nằm trong `VERSION`) | error (P1a-2) |
| Không thư mục nào trong `.claude/skills/` trùng tên skill core (bản project sẽ che bản plugin, P0-Q5) | error, **từ P5**, chỉ khi plugin đã bật; trước P5 các skill core đang nằm trong project |
| `deny` phủ hết `protectedPaths`: so khớp đúng chuỗi, không nhận glob rộng hơn. Thư mục → `Edit(<dir>/**)`, file → `Edit(<file>)`, `.env` → `Edit(**/.env*)` và `Read(**/.env)` (không bắt `Read(**/.env*)` để `.env.example` vẫn đọc được) | error (P1a-3) |
| Có `Bash(claude plugin:*)` trong `deny` | error, **từ P5** |
| Hook guard được đăng ký trong `settings.json` và trỏ tới `.claude/agent-kit/` | error, **từ P1b** |
| `allow` và `--allowedTools` trong workflow chứa hết lệnh trong `checks` (trừ `lintFile`) và `fullCheck` | warning, chỉ báo phần **thiếu**, không báo phần thừa (quyền bổ sung là của Owner). Chỉ xét workflow có quyền `Edit`/`Write`: agent sửa code mới cần chạy check; reviewer chỉ đọc thì bỏ qua (P1a-3) |
| CODEOWNERS phủ hết `protectedPaths` (hiểu được dòng `*`; dòng khớp cuối cùng thắng; không có file → một warning) | warning (P1a-3) |
| Còn placeholder trong config | error (P1a-1 đã có trong validator) |
| Còn placeholder trong `AGENTS.md`, governance, workflows | error, **từ P4**: các file này đang có chữ hợp lệ dạng `<script>`, nên P4 phải định nghĩa token riêng, ví dụ `<TODO: ...>` |
| `AGENTS.md` có `## Core rules (agent-kit vX.Y)` và `## Project`; X.Y khớp `VERSION` | warning, **từ P4** (P4 mới viết hai heading này) |
| File trong `.claude/agent-kit/` khớp checksum ghi trong `VERSION` (không bị sửa tại chỗ) | error, **từ P5**: repo kit sinh checksum lúc phát hành; không có lệnh ghi checksum trong project, vì agent chạy được lệnh đó thì checksum mất tác dụng |

`project.config.schema.json` (P1a-2, draft-07) theo đúng schema rút gọn, kể cả rule `sources` bắt buộc khi có `lintFile`/`typecheck`;
schema chỉ để editor gợi ý, `config.mjs` mới là chuẩn, và test so key, pattern của hai bên để không lệch.

Việc kiểm tra core không chứa tên riêng của project **không** nằm trong `doctor` (core trong plugin không có
trong repo). Việc đó do `kit-neutral.test.mjs` làm trong CI của kit.

## 7. Các phase

Mỗi phase là một PR, chạy đủ flow (planner → coder/tester → reviewer, có handoff). Cột Owner là việc
đụng tới protected path. Trong P1–P4 mọi thứ còn nằm trong ShopLab; tới P5 mới tách repo.

### P0 · Spike phân phối · ✅ xong 09/12

Kết quả chi tiết ở [agent-kit-decision.md](agent-kit-decision.md). Tóm tắt: agent của plugin có namespace (Q1); subagent gọi được
skill của plugin bằng tên trần (Q2); action có input `plugins`/`plugin_marketplaces` nhưng chưa chạy thật trong CI (Q3);
hooks từ mọi nguồn cộng dồn (Q4); trùng tên thì hai bản cùng tồn tại và tên trần trỏ về bản của project (Q5);
subagent không tự nhận `AGENTS.md` (Q6).

### P1a · Config, schema, doctor, fixtures

Tách thành 3 PR vì toàn bộ P1a vượt 500 dòng (handoff: `.ai/runs/agent-kit-p1a/`):
- **P1a-1 · ✅ xong 09/12:** `config.mjs` (validator), `.claude/project.config.json` (schema rút gọn), 2 fixture,
  `config.test.mjs`, config vào `PROTECTED`; Owner thêm `deny` cho config và `Edit(**/.env*)`.
- **P1a-2 · ✅ xong 09/12:** `doctor.mjs` (kiểm tra nội dung repo), `project.config.schema.json`, `VERSION`, `doctor.test.mjs`; thêm `doctor` vào script `test`.
- **P1a-3 · ✅ xong 09/12:** `doctor` so config với `deny`, `allow`/`--allowedTools`, CODEOWNERS; `--print settings|allowed-tools|codeowners`.
  Thêm: chạy `doctor.mjs` qua symlink hiện không làm gì và exit 0 (so `argv[1]` chưa qua `realpath`), sửa kèm test (review P1a-2).

`deny` cho `.claude/agent-kit/**` để tới cuối P1b (D3), vì nếu thêm sớm thì các PR sau không tạo được file trong thư mục đó.
**Done:** `pnpm test` pass; `doctor` trên ShopLab không có error; mỗi kiểm tra đã làm ở mục 6 có một fixture sai
và in đúng gợi ý sửa.

### P1b · Hooks đọc config

- Chuyển `guard-protected-paths.mjs` và `lib.mjs` vào `.claude/agent-kit/`. `PROTECTED` = danh sách core ∪ config. Guard fail closed.
- `lintTarget`/`changedApps` dùng `apps[].path/sources`, xử lý được `path: "."`.
- `lint-file.mjs` chạy `checks.lintFile`. `typecheck-on-stop.mjs` đổi tên thành `check-on-stop.mjs`, chạy
  `checks.typecheck` (bỏ qua app nào không có). `MAX_BLOCKS` là hằng số 3 của kit; prefix file tạm là hằng số trung lập
  cộng hash đường dẫn project (bản cũ `typecheck-on-stop.mjs`, đã xoá ở phase B, viết cứng `shoplab-typecheck-` và `apps/`).
  Trong lúc chưa có plugin, hai hook này nằm ở `.claude/hooks/`.
- Test hooks chạy trên cả 3 fixture; cập nhật hooks README.
- **Lưu ý (phase B):** guard mới đưa `.claude/agent-kit/` vào danh sách core, nên ngay khi `settings.json` trỏ tới guard mới
  (bước Owner 1), mọi lệnh Bash ghi vào `.claude/agent-kit/` đã bị chặn, sớm hơn bước thêm `deny`. Từ đó, sửa file
  trong kit cần Owner sửa hoặc cho phép rõ ràng.
- ~~Lint/typecheck cho các file `.mjs` trong `.claude/`~~ **Quyết định (Owner, 09/12, D8 phương án b):** không làm.
  Root không có eslint/typescript; làm đúng cần thêm devDeps ở root (dependency mới). Chấp nhận mức hiện tại:
  `node --test` import hoặc spawn mọi file của kit, nên lỗi cú pháp đã làm `pnpm test` fail.
- ~~Xem lại `sources.exts` rỗng~~ **Đã xong ở P1a (D9):** `config.mjs` bắt `exts` không rỗng và bắt buộc có `sources`
  khi có `lintFile`/`typecheck`.

Khoảng 9 file. Owner: sửa đường dẫn hook trong `settings.json` (guard → `.claude/agent-kit/`, `check-on-stop`);
thêm `.claude/agent-kit/` vào `protectedPaths` của config (sửa tay) và `Edit(.claude/agent-kit/**)` vào `deny` (O4).
Hai file guard di chuyển vào path protected nên phải tạo ở chỗ mới trước, Owner thêm `deny` sau. Cách làm
giống P1a: một PR, Owner sửa `settings.json` trước khi merge.
**Done:** `pnpm test` pass; các lệnh "Try it" trong hooks README ra đúng exit code; sửa thử một file `.ts`
thì lint hook vẫn bắt lỗi.

### P2 · Agents core

- `be-coder` + `fe-coder` gộp thành **`coder`**: gọi với `app: <name>`, chỉ sửa trong `app.path` (cộng với
  file mà plan ghi rõ là contract chung, ví dụ `client.ts`). Handoff `NN-coder-<app>.md`.
- `planner`: plan theo từng app; risk flags từ `securityPaths`, path khớp `reviews`, và các vùng nhạy cảm ghi trong
  `AGENTS.md`/governance. Skill chọn theo `description`.
- `tester`: chỉ sửa file test theo mục `## Tests` của `<app>/AGENTS.md`; chạy `checks`, `fullCheck` và các lệnh
  bổ sung (e2e…) ghi trong Commands của `AGENTS.md`. Đoạn mở đầu
  sửa luôn lỗi hiện tại: `tester.md` chưa bảo agent đọc `AGENTS.md`.
- `reviewer`: dùng `baseBranch`, `limits` (`maxFiles`, `maxLines`); với mỗi `reviews` khớp path thì áp checklist đó; `<verdict>: FAIL` ⇒ `VERDICT: FAIL`.
- `security-reviewer`: baseline chung (authZ/IDOR, input validation, secrets/PII, injection, lỗi trả về chung chung,
  migration phá dữ liệu) + mục `## Security` của `<app>/AGENTS.md` (đọc qua `apps[].docs`). P2 tạo mục `## Security` trong `apps/api/AGENTS.md` từ phần
  NestJS hiện có trong agent (ví dụ `user.sub`, `passwordHash`).
- Skill gọi bằng tên trần; agent không gọi agent khác (mục 3). Quy trình planner/tester/reviewer, `.ai/runs/` và
  giới hạn 3 lần sửa là chữ cố định trong agents và Core rules, không lấy từ config.
- Thêm `kit-neutral.test.mjs`, regex chặn: `apps/`, tên package manager, `master`/`main` dùng như tên branch, đuôi file của stack.
- Cập nhật `.ai/runs/README.md` (role `coder`) và `CLAUDE.md` (danh sách role).

Khoảng 10 file. Owner: sửa `ai-agent.yml` dòng 62 (`be-coder and/or fe-coder` → `coder, once per app in the plan`).
**Done:** `kit-neutral` pass trên agents. Hiện chưa có handoff planner nào để so (`.ai/runs/` chỉ có README),
nên làm thế này: chạy planner **cũ** (trước P2) và planner **mới** trên cùng một issue nhỏ còn mở, lưu cả hai
output, so đủ 7 mục, AC tương đương, risk flags giống nhau.

### P3 · Process skills

- `escalate`: dùng **ID trigger cố định** (`out-of-scope`, `ambiguous`, `ci-red`, `review-fail`,
  `sensitive-area`, `security-fail`, `budget`) thay cho số rule; label (`needs-human`, `needs-human-review`) lấy từ governance và `AGENTS.md`. Bước "Owner
  ghi vào `evidence/L5/exceptions.md`" là của ShopLab, chuyển sang phần Project của `AGENTS.md`.
- `open-pr`: dùng `baseBranch`; "điền mọi mục của PR template". Phần KPI, `evidence/kpi/`, `--label level:Lx`,
  `scripts/collect-evidence.sh` là của ShopLab, chuyển vào PR template của ShopLab và `.claude/local/` (agent nào mở PR thì role đó).
- `fix-bug`, `write-tests`: bỏ ví dụ của stack/domain (`cart.service.spec.ts`, `renderWithProviders`, stock,
  DTO) và trỏ tới mục `## Tests` có sẵn trong `<app>/AGENTS.md`. Dòng `SEEDED BUG` chuyển vào phần Project của `AGENTS.md`.
- `systematic-debugging`: "ShopLab note" (3 ý) chuyển vào `AGENTS.md`, phần Project. (`verification-before-completion` không có note.)
- `apps/*/AGENTS.md`: thêm vào mục `## Tests` các ví dụ chuyển ra từ skills.
- `THIRD_PARTY_NOTICES.md`: cập nhật mục "Local changes".

Khoảng 10 file. Nếu vượt 500 dòng thì tách P3a (skills) và P3b (`AGENTS.md`).
Owner: thêm ID trigger vào `governance/escalation-and-approval.md`, đặt cạnh số 1–7.
**Done:** `kit-neutral` pass trên toàn bộ core; `doctor` không có error; `pnpm test` pass.

### P4 · `AGENTS.md` core + project, templates

`AGENTS.md` chia thành `## Core rules (agent-kit v1.0)` (copy nguyên) và `## Project`. Không dùng include,
vì Copilot và Cursor đọc file phẳng. Viết `templates/` (tạm đặt trong `docs/agent-kit-templates/`, P5 chuyển
sang repo kit) từ chính ShopLab, đã gỡ phần riêng: config, `settings.json`, `AGENTS.md`, governance (dùng ID trigger),
2 workflows (khối `# PROJECT: setup`), PR template, `ai-runs-README.md`.
**Done:** diff của `AGENTS.md` chỉ là di chuyển nội dung (reviewer đối chiếu từng rule); `doctor` chạy trên
template báo đúng các placeholder.

### P5 · Tách repo `agent-kit`, ShopLab dùng plugin

```
agent-kit/
├─ .claude-plugin/plugin.json        name "agent-kit", version
├─ .claude-plugin/marketplace.json   để cài bằng plugin_marketplaces / extraKnownMarketplaces
├─ agents/  skills/                  core
├─ hooks/hooks.json + lint-file.mjs, check-on-stop.mjs
├─ project-files/                    bản gốc của .claude/agent-kit/ (guard, lib, config, doctor, schema, VERSION)
├─ templates/  fixtures/
├─ docs/ADOPTING.md  CHANGELOG.md  THIRD_PARTY_NOTICES.md (+ LICENSE của skill bên thứ ba)
└─ .github/workflows/test.yml        node --test, kit-neutral, doctor trên fixtures
```

ShopLab:
- Xóa agents, process skills và 2 hook đã chuyển vào plugin.
- Copy lại `.claude/agent-kit/` từ tag.
- `CLAUDE.md` gọi `agent-kit:<role>`.
- Đường dẫn test trong `package.json` gốc trỏ tới `.claude/agent-kit/`.

Owner:
- Tạo repo **public** (đã chọn): CI cài bằng `plugin_marketplaces`, không cần token. Trước khi push lần đầu, rà để
  `templates/` và `fixtures/` không còn thông tin riêng của ShopLab (tên GitHub trong CODEOWNERS/governance, số issue, link nội bộ).
- `settings.json`: thêm `extraKnownMarketplaces` + `enabledPlugins`, **bỏ** hook lint/check (P0-Q4), giữ hook guard,
  thêm `deny` `Bash(claude plugin:*)`.
- Workflows: `ai-agent.yml` gọi `agent-kit:<role>`; `ci.yml` dòng 103–104 đang bảo "apply `.claude/agents/reviewer.md`"
  (file này sẽ không còn) nên đổi thành gọi subagent `agent-kit:reviewer`/`agent-kit:security-reviewer` và thêm `Task` vào tool của job review;
  thêm input `plugins`/`plugin_marketplaces`.

**Phải kiểm chứng trong P5** (P0 chưa thử được): hooks và agents của plugin chạy trong `claude-code-action`;
hook của plugin nhận được `CLAUDE_PROJECT_DIR` (P0 mới xác nhận `CLAUDE_PLUGIN_ROOT`).
**Done:** AC4.

### P6 · Pilot trên project thứ 2

Một project khác domain, tốt nhất cũng khác stack. Làm theo `ADOPTING.md`, đo thời gian và số file phải sửa.
Mỗi lần phải sửa core là một bug của kit: sửa trong `agent-kit` rồi phát hành bản mới.
**Done:** AC5; ít nhất 1 issue đi hết flow với `VERDICT: PASS`.

## 8. Thứ tự và phụ thuộc

| Phase | Branch / PR | Phụ thuộc | Việc của Owner |
|---|---|---|---|
| P0 | – | – | duyệt quyết định |
| P1a-1 ✅ | `chore/agent-kit-config-doctor` | P0 | `deny` cho config và `.env*` (đã làm) |
| P1a-2 ✅, P1a-3 ✅ | `chore/agent-kit-doctor`, `chore/agent-kit-doctor-sync` | P1a-1 | — |
| P1b | `chore/agent-kit-hooks-config` | P1a-1 | đường dẫn hook trong `settings.json`; `deny` và `protectedPaths` cho `.claude/agent-kit/` |
| P2 | `chore/agent-kit-generic-agents` | P1a | `ai-agent.yml` dòng 62 |
| P3 | `chore/agent-kit-generic-skills` (a/b) | P1a | ID trigger trong governance |
| P4 | `docs/agent-kit-agents-md-templates` | P2, P3 | review |
| P5 | repo mới + `chore/agent-kit-adopt-plugin` | P1b, P4 | repo, `settings.json`, 2 workflows |
| P6 | project thứ 2 | P5 | chọn project, governance |

P1b, P2 và P3 chạy song song được sau P1a. Chưa ước lượng thời gian cho P1a–P6: sẽ ước lượng ở bước planner của từng PR.

## 9. Checklist áp dụng cho project mới

1. Cài plugin `agent-kit` (pin tag) và copy `project-files/` vào `.claude/agent-kit/`.
2. Copy `templates/project.config.json` và điền; editor gợi ý trường theo schema.
3. Chạy `doctor`, sửa theo từng dòng cho tới khi hết error.
4. Dán `doctor --print settings` vào `.claude/settings.json`, rồi tự thêm các quyền riêng của project.
5. Viết phần `## Project` của `AGENTS.md`, và `<app>/AGENTS.md` (`## Tests` và Commands là **bắt buộc**, `## Security`).
6. Viết 1–2 review skill của domain; dùng lại hoặc viết skill theo stack nếu cần.
7. Owner: governance, CODEOWNERS, workflows (`# PROJECT: setup`, `--allowedTools` lấy từ `doctor`), branch protection.
8. Chạy `doctor` lần nữa, rồi chạy thử một issue nhỏ qua đủ flow.

## 10. Rủi ro

| Rủi ro | Giảm thiểu |
|---|---|
| Gộp coder hoặc viết lại agents làm L5 mất kỷ luật đã sửa ở rules-changelog #2 | Giữ nguyên các câu "cổng" (open-pr chặn khi thiếu handoff; reviewer coi thiếu handoff là major); sau P2 và P5 chạy lại 1 issue L5 thật |
| Agent làm yếu guard hoặc config trong session local | Sau P1a/P1b, config, guard và `lib.mjs` đều thuộc `protectedPaths` + `deny`. Guard đã chặn lệnh Bash ghi vào `.claude/agent-kit/` (danh sách core); `deny` cho tool Edit/Write thêm ở bước cuối P1b; ở PR thì `*` trong CODEOWNERS vẫn bắt review |
| Tắt plugin thì mất lint/check | Chấp nhận được (CI vẫn chạy lint/typecheck); guard không phụ thuộc plugin; deny `Bash(claude plugin:*)` |
| Hooks/agents của plugin không chạy trong CI | Kiểm chứng ở P5; dự phòng: checkout kit rồi truyền `--plugin-dir` |
| Repo public làm lộ thông tin riêng của ShopLab | `kit-neutral.test.mjs` chặn thêm handle GitHub, email và số issue trong `templates/` và `fixtures/`; Owner rà trước lần push đầu tiên |
| Agent đọc config sai | Schema phẳng, tên trường tự giải thích; mỗi agent chỉ dùng vài trường, có ghi rõ trường nào |
| Lệch giữa config và `settings.json`/workflow | `doctor` báo trong test/CI và in phần cần dán |
| `.claude/agent-kit/` lệch version với plugin | `VERSION` ghi tag; P5 kiểm tra cách so với tag của marketplace (chưa rõ định dạng, cần thử) |
| Trừu tượng hóa sớm | Không có stack pack, generator hay hỗ trợ GitLab cho tới khi có project thật cần |

## 11. Lịch sử thay đổi

### v3 → v3.1 (Owner, 09/12: schema rút gọn, sau review P1a-1)

| Field bỏ | Thông tin nằm ở đâu |
|---|---|
| `name` | hook đã hash đường dẫn project cho file tạm |
| `limits.maxFixAttempts`, `limits.maxStopBlocks` | hằng số 3 của kit |
| `apps[].tests` | `## Tests` trong `<app>/AGENTS.md` (`suffixes` cũng không diễn tả được `test_*.py`) |
| `apps[].extraChecks` | Commands trong `AGENTS.md` |
| `extraAllow` | Owner tự giữ trong `settings.json` |
| `taskSkills` | `description` của skill; cờ security suy từ `securityPaths` |
| `reviews[].exts` | prefix path là đủ |
| `security.areas`, `security.checklist`, `escalation` | governance và `<app>/AGENTS.md` (`## Security`) |
| `flow` | quy trình cố định của kit |

Thêm: `securityPaths`; rule "có `lintFile`/`typecheck` thì phải có `sources`"; field lạ bị báo lỗi.
Thêm vào P1b: lint các file `.mjs` trong `.claude/` (sau đó Owner chọn không làm, xem P1b D8).

### v2 → v3 (review sau P0)

| # | Chỗ sai ở v2 | Sửa ở v3 |
|---|---|---|
| 1 | `doctor` và guard dự kiến nằm trong plugin, nhưng `pnpm test`/CI không biết đường dẫn cài plugin, và tắt plugin là mất guard | Thêm phần "core copy vào repo" `.claude/agent-kit/` (mục 3) |
| 2 | P2 bảo agent gọi `agent-kit:` từ P2, trong khi plugin tới P5 mới có, nên gọi sẽ lỗi | Skill gọi bằng tên trần; tên `agent-kit:` chỉ dùng ở orchestrator, từ P5 |
| 3 | Done của P2 so với `.ai/runs/32/01-planner.md`, file này **không tồn tại** (B-22 chạy trước khi có quy định handoff) | So planner cũ với planner mới trên cùng một issue |
| 4 | AC3 ghi "≤ 5 file bắt buộc", nhưng bảng mục 5 có 3 + 3 + 2 | 3 file bắt buộc + 5 file template tùy cách chạy |
| 5 | `$schema` trỏ `./agent-kit/…` nhưng P1a đặt schema trong `.claude/hooks/` | Thống nhất `.claude/agent-kit/` |
| 6 | `doctor` kiểm tra file core không chứa tên riêng, nhưng với plugin thì core không có trong repo | Chuyển sang `kit-neutral` trong CI của kit |
| 7 | `doctor` báo error khi thiếu executable, nên fail trước khi cài dependency | Hạ xuống warning |
| 8 | P3 ghi `verification-before-completion` có "ShopLab note" (không có), và chuyển note sang `.claude/local/` (cơ chế đó dành cho agent, không cho skill) | Chỉ `systematic-debugging` có note; chuyển vào `AGENTS.md` |
| 9 | Trỏ tới mục "Testing"/"Security" trong app `AGENTS.md`; thực tế đang có `## Tests`, chưa có `## Security` | Dùng `## Tests`; P2 tạo `## Security` |
| 10 | P5 chưa nói `ci.yml` dòng 103–104 đọc `.claude/agents/reviewer.md` theo đường dẫn | Owner đổi thành gọi subagent `agent-kit:reviewer` |
| 11 | Thiếu `marketplace.json`, license của skill bên thứ ba, kiểm tra `CLAUDE_PROJECT_DIR` trong hook của plugin | Thêm vào P5 |
| 12 | Reviews dùng prefix `pages/Order` (đoán), các phần escalate/open-pr còn sót chi tiết ShopLab (`evidence/L5`, `level:Lx`) | Prefix `CartPage`/`OrdersPage` theo file thật; liệt kê đủ chi tiết cần chuyển |
| 13 | Bảng thứ tự/phụ thuộc bị mất ở v2 | Thêm mục 8 |
| 14 | `otherCommands` lẫn hai kiểu cú pháp | Đổi thành `extraAllow` theo cú pháp permission |

### v1 → v2

Config có `backend/frontend` → app generic + một `coder`; hooks gọi cứng ESLint/pnpm → `checks` có thể cấu hình;
lệnh lặp 4 chỗ → `doctor`; slot cố định → `taskSkills`; `domainReviews` và ui-review → gộp thành `reviews`; số rule →
ID trigger; fork core → `.claude/local/`; tính tổng quát chỉ kiểm ở P6 → 3 fixture từ P1a; thêm `schemaVersion`.
