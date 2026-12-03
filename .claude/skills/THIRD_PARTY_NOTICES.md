# Third-party skills

These are copied from [obra/superpowers](https://github.com/obra/superpowers)
(commit `22f0b463e7a5e579904dd6211a520321035526f7`, MIT license, text below):

| Skill | Local changes |
|---|---|
| `systematic-debugging` | Cross-references renamed (`superpowers:` prefix dropped). Removed `find-polluter.sh` (npm-only) and `condition-based-waiting-example.ts` (imports a module that does not exist here); their mentions now point to the ShopLab equivalents. |
| `systematic-debugging` (cont.) | Added a "ShopLab note". Removed `defense-in-depth.md` (adds validation beyond the task). Its failing-test reference points to `fix-bug`. |
| `write-tests/writing-good-tests.md` | Reference file from upstream `test-driven-development` (the skill itself is not imported: its test-first-for-everything rule conflicts with `AGENTS.md`). Dropped one `superpowers:writing-skills` reference. |
| `verification-before-completion` | None. |

`frontend-design` is copied from [anthropics/skills](https://github.com/anthropics/skills)
(commit `6e83444ffacecd38b93d1be8381967de84a427f6`, Apache License 2.0, full text in
`frontend-design/LICENSE.txt`). Local change: a "ShopLab note" block added under the title of `SKILL.md`.

`web-design-guidelines` is copied from
[vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) (commit
`5a37a6329fbad3666c3207392a6a7c0110e92efb`; MIT according to its README and the skill's `license`
field, the repository ships no LICENSE file). Local changes:

| Skill | Local changes |
|---|---|
| `web-design-guidelines` | Rules snapshot `references/command.md` unchanged (SHA-256 as in `SKILL.md`). Replaced the curl-based update steps with an Owner-only note and added a "ShopLab note". |

To update: copy the upstream folders again, re-apply the changes above and update the commit id.
Project rules (`AGENTS.md`, `apps/*/AGENTS.md`, `governance/`) always win over these skills.

---

MIT License

Copyright (c) 2025 Jesse Vincent

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
