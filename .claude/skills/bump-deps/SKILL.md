---
name: bump-deps
description: Bump minor and patch dependencies in apps/api and apps/web and fix what breaks. Use for dependency-update chores such as B-27. Major bumps and new packages are out of scope.
---

# Bump dependencies

1. List: `pnpm outdated -r`. Sort each package into patch/minor or major.
   For `0.x` versions a minor bump counts as major (`typeorm` 0.3 → 0.4 is major).
2. Majors are out of scope: do not bump them. List them in the PR; use `escalate` if the issue requires one.
3. Update within the existing ranges: `pnpm update -r` (never `--latest`). Do not add or remove
   packages and do not change `packageManager`.
4. Check `git diff -- '**/package.json'`: no major version changed and only version numbers moved.
5. Run the full Definition of Done: `pnpm lint`, `pnpm typecheck`, `pnpm test`, API e2e and UI e2e.
6. Fix breakages with small code changes. If one package needs more than a small change, restore its
   line in `package.json` from `git diff`, run `pnpm install`, and list it in the PR as "needs follow-up".
7. One commit, `chore(deps): bump minor/patch dependencies`. The PR has a table `package | old | new`.
