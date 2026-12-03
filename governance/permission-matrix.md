# Permission Matrix

| Hành động | Agent | Người (owner) | Cơ chế enforce |
|---|---|---|---|
| Đọc code, issue | ✅ | ✅ | — |
| Tạo branch, commit | ✅ | ✅ | `.claude/settings.json` allow |
| Chạy lint, typecheck, test, e2e (test DB) | ✅ | ✅ | allow |
| Tạo migration mới | ✅ (phải gắn `needs-human-review`) | ✅ | skill `db-migration` + CODEOWNERS cho `migrations/` |
| Sửa migration đã có | ❌ | ⚠️ hạn chế | settings deny `Edit(apps/api/src/database/migrations/**)` |
| Chạy migration trên DB production | ❌ | ✅ | chỉ qua pipeline deploy có approval |
| Mở PR, comment issue/PR | ✅ | ✅ | workflow permissions |
| Sửa `.github/workflows/`, `governance/`, `.claude/settings.json` | ❌ | ✅ | settings deny + CODEOWNERS |
| Đọc secrets, `.env` | ❌ | ✅ | settings deny; secret chỉ có trong Actions |
| Push lên `master`, force push | ❌ | ❌ (qua PR) | branch protection |
| Merge PR | ❌ | ✅ | branch protection: required review từ CODEOWNERS |
| Deploy production | ❌ | ✅ | environment protection rules |
| Gọi network tùy ý (`curl`) | ❌ | ✅ | settings deny |

**Bằng chứng cần lưu:** screenshot branch protection, file `CODEOWNERS`, `.claude/settings.json`
và 1 log cho thấy agent bị từ chối khi thử một hành động bị cấm (nếu có).
