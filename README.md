# rngesus — Claude Code Plugins

A personal plugin marketplace for [Claude Code](https://claude.com/claude-code).

## Install

```shell
/plugin marketplace add adrianlyjak/agent-plugins
/plugin install viz@rngesus
```

## Plugins

| Plugin | Skills | Description |
|--------|--------|-------------|
| **viz** | `/viz:diagram`, `/viz:wireframe` | D2 diagrams and HTML wireframes with visual iteration |

## viz

### diagram

Create D2 diagrams from research documents, with iterative visual refinement. Supports tldraw eject for collaborative editing.

**Prerequisites**: [d2](https://d2lang.com/) (`brew install d2`)

### wireframe

Create schematic HTML wireframes with a shared stylesheet, iterating via headless Chrome screenshots.

**Prerequisites**: Node.js (Playwright auto-installs on first run)

## License

MIT
