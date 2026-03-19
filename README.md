# rngesus — Claude Code Plugins

A personal plugin marketplace for [Claude Code](https://claude.com/claude-code).

## Install

```shell
/plugin marketplace add adrianlyjak/rngesus-plugins
/plugin install viz@rngesus
/plugin install tidy@rngesus
```

## Plugins

| Plugin | Skills | Description |
|--------|--------|-------------|
| **viz** | `/viz:diagram`, `/viz:wireframe` | D2 diagrams and HTML wireframes with visual iteration |
| **tidy** | `/tidy:tidy-actions` | Repo tidying — GitHub Actions upgrades, simplification, speed optimization |

## viz

### diagram

Create D2 diagrams from research documents, with iterative visual refinement. Supports tldraw eject for collaborative editing.

**Prerequisites**: [d2](https://d2lang.com/) (`brew install d2`)

### wireframe

Create schematic HTML wireframes with a shared stylesheet, iterating via headless Chrome screenshots.

**Prerequisites**: Node.js (Playwright auto-installs on first run)

## tidy

### tidy-actions

Audit and tidy GitHub Actions workflows across three dimensions: **version freshness** (upgrade outdated actions via [simonw/actions-latest](https://github.com/simonw/actions-latest) and GitHub API), **simplicity** (remove redundant config, hoist duplicated env/working-directory, flag unnecessary verbosity), and **speed** (add caching, concurrency groups, path filters, optimize checkout depth).

**Prerequisites**: `gh` CLI (authenticated)

## License

MIT
