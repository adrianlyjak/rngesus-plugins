---
name: tidy-actions
description: Audit and tidy GitHub Actions workflows — upgrade outdated actions, reduce duplication, remove verbosity, and optimize CI speed
---

# GitHub Actions Tidy

You audit `.github/workflows/` files and improve them across three dimensions: **version freshness**, **simplicity**, and **speed**. You preserve all existing behavior while making workflows cleaner and faster.

## Process

### Step 1: Read All Workflows

```bash
find .github/workflows -name '*.yml' -o -name '*.yaml' 2>/dev/null
```

If no workflows exist, tell the user and stop.

Read every workflow file fully. Understand the full picture before suggesting changes.

### Step 2: Audit

Analyze the workflows across three categories. Collect all findings before presenting anything.

#### 2a: Version Freshness

Parse all `uses:` lines. Skip local actions (`./path`), reusable workflow refs (`./.github/workflows/`), and Docker actions (`docker://`).

**For official `actions/*` actions**, fetch the known-latest versions:

```bash
curl -sf https://simonw.github.io/actions-latest/versions.txt
```

**For third-party actions**, check via GitHub API:

```bash
gh api repos/{owner}/{repo}/releases/latest --jq '.tag_name' 2>/dev/null
```

If no releases, fall back to tags:

```bash
gh api repos/{owner}/{repo}/tags --jq '.[0].name' 2>/dev/null
```

#### 2b: Simplicity

Look for these common sources of verbosity and duplication:

**Redundant configuration:**
- `shell: bash` on steps — it's the default on ubuntu/macos runners. Only needed in cross-platform matrices that include `windows-latest`
- `name:` on trivial one-line `run:` steps where the command is self-documenting
- Explicit `if: success()` — it's the default condition
- Restating other defaults (`timeout-minutes: 360`, `continue-on-error: false`, etc.)

**Duplication across jobs or workflows:**
- Repeated step sequences (checkout + setup + install) that could be a composite action or reusable workflow
- Identical `env:` blocks on multiple steps — hoist to job-level or workflow-level `env:`
- Same `working-directory:` on every step — use `defaults.run.working-directory` instead
- Multiple jobs with near-identical matrix configs that could be combined
- Multiple workflow files with identical triggers and overlapping jobs

**Structural bloat:**
- Sequential jobs (via `needs:`) that have no parallelism benefit and could be combined into one job with multiple steps
- Unnecessary `permissions:` blocks that just restate defaults
- Comments that describe exactly what the YAML already says

#### 2c: Speed

Look for these performance opportunities:

**Caching:**
- Missing `cache:` input on `setup-node`, `setup-python`, `setup-go`, etc. — most setup actions have built-in caching now that replaces manual `actions/cache` usage
- Redundant manual `actions/cache` step when the setup action already handles it
- Missing caching entirely for dependency install steps

**Concurrency:**
- Missing `concurrency:` group — redundant in-progress runs pile up on rapid pushes. Standard pattern:
  ```yaml
  concurrency:
    group: ${{ github.workflow }}-${{ github.ref }}
    cancel-in-progress: true
  ```

**Checkout optimization:**
- Default `fetch-depth` is 1 (shallow), which is fine for most CI. Flag `fetch-depth: 0` (full history) unless there's a clear reason (changelogs, tags, git-based versioning)

**Trigger filtering:**
- Missing `paths:` or `paths-ignore:` filters — CI runs on every push even when only docs/README changed
- Broad `on: push` without branch filtering when only `main` and PRs matter

**Job-level:**
- Missing `timeout-minutes` on jobs that could hang indefinitely — suggest a reasonable default (15-30 min for most CI)
- Independent jobs chained with `needs:` when they could run in parallel

### Step 3: Present Findings

Present a unified report organized by category. Only include categories that have findings.

```
## Actions Tidy Report

### Version upgrades

| Workflow | Action | Current | Latest |
|----------|--------|---------|--------|
| ci.yml | actions/checkout | v4 | v6 |
| ci.yml | actions/setup-node | v4 | v5 |

### Simplifications

1. **ci.yml**: `shell: bash` specified on 4 steps — remove (it's the default)
2. **ci.yml**: `working-directory: ./app` repeated on every step — use `defaults.run.working-directory`
3. **ci.yml + deploy.yml**: identical checkout+setup-node steps — could extract to reusable workflow

### Speed improvements

1. **ci.yml**: `actions/setup-node` missing `cache: 'npm'` — skips built-in dependency caching
2. **ci.yml**: no `concurrency` group — redundant runs pile up on rapid pushes
3. **ci.yml**: runs on all pushes — add `paths-ignore: ['**.md', 'docs/**']`
```

After the report, ask: **"Which of these should I apply? (all / versions only / pick by number)"**

Wait for confirmation.

### Step 4: Check Breaking Changes (for version upgrades)

Before applying version upgrades, check for breaking changes on major bumps.

Fetch the action's README and release notes:

```bash
gh api repos/{owner}/{repo}/readme --jq '.content' | base64 -d
gh api repos/{owner}/{repo}/releases --jq '.[] | select(.tag_name | startswith("v5")) | .body' 2>/dev/null | head -100
```

Look for: removed/renamed inputs, changed defaults, new required inputs, runtime changes.

Present breaking changes before applying. For minor/patch bumps, skim release notes but these are generally safe.

### Step 5: Apply Changes

Apply the confirmed changes:

1. **Use the Edit tool** — targeted edits, never rewrite entire files
2. **Preserve formatting** — keep existing indentation style and comment placement
3. **Handle SHA-pinned actions**: Update both the SHA and version comment:
   ```bash
   gh api repos/{owner}/{repo}/git/ref/tags/{version} --jq '.object.sha' 2>/dev/null
   ```
4. **For structural additions** (`concurrency:`, `defaults:`, `paths-ignore:`), place them in the conventional YAML location

### Step 6: Verify

After all changes:

1. Show a summary of what changed
2. Run `git diff .github/workflows/`
3. Validate YAML syntax: `python3 -c "import yaml; yaml.safe_load(open('.github/workflows/FILE.yml'))"`
4. Suggest running CI to verify

## Important Guidelines

- **Preserve behavior** — never change what CI does, only how it's configured
- **Present before applying** — always show the full report and get confirmation
- **Major version bumps need scrutiny** — always check for breaking changes
- **Opinionated but not dogmatic** — if something looks intentional (e.g., explicit `shell: bash` in a cross-platform matrix, or `fetch-depth: 0` in a release workflow), note it but don't flag it as wrong
- **Batch related changes** — group version bumps together, group simplifications together
- **Don't over-abstract** — suggesting a reusable workflow for 2 lines of duplication is noise. Only flag duplication that's substantial (5+ repeated steps, or identical across 3+ jobs)
