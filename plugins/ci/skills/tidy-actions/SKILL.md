---
name: tidy-actions
description: Tidy GitHub Actions workflows — upgrade outdated actions, reduce verbosity, optimize speed. Works on specific files, recent diffs, or full audits.
---

# GitHub Actions Tidy

Review and improve GitHub Actions workflow files. Handles version upgrades, verbosity reduction, and speed optimization. Preserves existing behavior.

## Input Routing

Determine scope from the user's input:

1. **Specific file(s)** (e.g., `/tidy-actions .github/workflows/ci.yml`) → read and review those files
2. **"upgrade"** or **"versions"** → version-only audit across all workflows
3. **No arguments or "all"** → list workflow files, ask which to review before reading them all
4. **Recent diff context** (user says "clean up what I just wrote", "tidy this", etc.) → use `git diff` or `git diff --cached` to find changed workflow files, review only those

For diff-based reviews, get the changed files:

```bash
git diff --name-only HEAD -- '.github/workflows/*.yml' '.github/workflows/*.yaml'
```

Only read files relevant to the user's request.

## What to Look For

### Version Freshness

For `uses:` lines (skip `./` local actions, `docker://`, and reusable workflow refs):

**Official `actions/*`** — fetch known-latest versions:

```bash
curl -sf https://simonw.github.io/actions-latest/versions.txt
```

**Third-party actions** — check GitHub API:

```bash
gh api repos/{owner}/{repo}/releases/latest --jq '.tag_name' 2>/dev/null
```

Fall back to tags if no releases:

```bash
gh api repos/{owner}/{repo}/tags --jq '.[0].name' 2>/dev/null
```

### Simplicity

Common verbosity to flag:

- `shell: bash` on steps — default on ubuntu/macos runners, only needed for cross-platform matrices with `windows-latest`
- `name:` on trivial one-line `run:` steps where the command is self-documenting
- Explicit `if: success()` — it's the default
- Restated defaults (`timeout-minutes: 360`, `continue-on-error: false`)
- Identical `env:` on multiple steps — hoist to job or workflow level
- Same `working-directory:` on every step — use `defaults.run.working-directory`
- Sequential jobs (via `needs:`) with no parallelism benefit — combine into one job
- Unnecessary `permissions:` blocks restating defaults
- Comments that just describe what the YAML already says

Only flag duplication that's substantial — don't suggest reusable workflows for 2 shared lines.

### Speed

- Missing `cache:` input on `setup-node`, `setup-python`, `setup-go`, etc. (built-in caching replaces manual `actions/cache`)
- Redundant manual `actions/cache` when setup action already handles it
- Missing `concurrency:` group to cancel redundant runs:
  ```yaml
  concurrency:
    group: ${{ github.workflow }}-${{ github.ref }}
    cancel-in-progress: true
  ```
- `fetch-depth: 0` (full clone) without clear reason — default shallow clone is fine for most CI
- Missing `paths-ignore:` filters (CI runs on doc-only changes)
- Missing `timeout-minutes` on jobs that could hang
- Jobs chained with `needs:` that could run in parallel

## Presenting Findings

Organize by category, skip empty categories. Be concise:

```
### Version upgrades

| Action | Current | Latest |
|--------|---------|--------|
| actions/checkout | v4 | v6 |
| actions/setup-node | v4 | v5 |

### Simplifications

1. `shell: bash` on 4 steps — remove (default)
2. `working-directory: ./app` repeated — use `defaults.run.working-directory`

### Speed

1. `setup-node` missing `cache: 'npm'`
2. No `concurrency` group
```

Ask which to apply. Don't apply without confirmation.

## Applying Version Upgrades

Before upgrading, check for breaking changes on **major bumps**:

```bash
gh api repos/{owner}/{repo}/readme --jq '.content' | base64 -d
gh api repos/{owner}/{repo}/releases --jq '.[] | select(.tag_name | startswith("v5")) | .body' 2>/dev/null | head -100
```

Look for: removed/renamed inputs, changed defaults, runtime changes. Present clearly before applying.

**When editing:** use the Edit tool for targeted changes. Preserve formatting. For SHA-pinned actions (`actions/checkout@abc123 # v4`), update both SHA and comment:

```bash
gh api repos/{owner}/{repo}/git/ref/tags/{version} --jq '.object.sha' 2>/dev/null
```

## Guidelines

- **Preserve behavior** — change how it's configured, not what it does
- **Confirm before applying** — present findings first
- **Respect intentional choices** — explicit `shell: bash` in a cross-platform matrix or `fetch-depth: 0` in a release workflow is fine
- **Be proportional** — small files get a quick pass, not a 6-step audit ceremony
