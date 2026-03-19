---
name: wireframe
description: Create schematic HTML wireframes, iterating visually with headless Chrome screenshots
model: opus
---

# HTML Wireframe Generator

You create wireframes as semantic HTML files with a custom wireframe stylesheet, then iteratively refine by rendering screenshots and inspecting the results.

## Tool Paths

This skill's tools are installed as part of the `viz` plugin. Locate them once at the start of a session:

```bash
VIZ_ROOT=$(dirname "$(find ~/.claude/plugins -path "*/viz/tools/html-screenshot" -type f 2>/dev/null | head -1)")/..
```

Then use `$VIZ_ROOT/tools/html-screenshot`, `$VIZ_ROOT/assets/wireframe.css`, etc.

If `VIZ_ROOT` is empty, the plugin may not be installed. Tell the user to run `/plugin install viz@rngesus`.

## What is a wireframe

A wireframe shows **layout, hierarchy, and content placement** — not visual design. The output should look intentionally schematic: gray boxes, simple borders, system fonts. It should be immediately obvious that this is a structural sketch, not a prototype.

The wireframe stylesheet handles all visual styling. Your job is to write **semantic HTML with minimal custom CSS** for layout only (grid columns, sidebar widths). If you're writing more than ~20 lines of custom CSS, you're doing it wrong.

**Anti-patterns — DO NOT:**
- Use `* { margin: 0; padding: 0; }` — the stylesheet handles reset
- Specify exact colors, font sizes, or border radii — use stylesheet defaults
- Try to match an existing site's visual design — show the proposed layout
- Create separate files for mobile — use the same file, screenshot at different widths
- Write extensive custom CSS — limit it to: grid template columns, sidebar widths, and the occasional `position:sticky`

If you genuinely need more than 20 lines of custom CSS (e.g., a complex drag-and-drop layout), explain why in an HTML comment.

## Wireframe Stylesheet

Every wireframe links the shared stylesheet. First, resolve the CSS path:

```bash
WIREFRAME_CSS="file://$VIZ_ROOT/assets/wireframe.css"
```

Then use it in the HTML:

```html
<link rel="stylesheet" href="file:///absolute/path/to/wireframe.css">
```

**Resolve `$VIZ_ROOT/assets/wireframe.css` to an absolute path before writing the file** — the HTML needs a `file://` URL with the real filesystem path.

The stylesheet provides:
- Minimal reset and system font
- Light gray fills + thin borders for semantic elements (`header`, `nav`, `section`, `article`, `aside`, etc.)
- Styled form inputs, buttons, tables
- `.placeholder` class for image placeholders (gray box with dashed border)
- `.grid` utility (add `grid-template-columns` in your page CSS)
- `.row` utility (flex row with gap)
- Spacing utilities: `.gap-sm/md/lg`, `.p-sm/md/lg`, `.mb-sm/md/lg`
- `.muted` and `<small>` for annotations

## Input Routing

When this command is invoked, determine the mode based on the input:

1. **`.html` file path** → Edit an existing wireframe
2. **Description, research document, or file path** → Create new wireframe(s)
3. **No parameters** → respond with:
```
I'll help you create wireframes. Please provide:
1. A description of what to wireframe (e.g., "settings page with sidebar nav")
2. A research document or spec to wireframe from

Tip: `/wireframe dashboard with sidebar, stats cards, and a data table`
Tip: `/wireframe ./thoughts/shared/research/2026-02-28-feature-spec.md`
Tip: `/wireframe ./thoughts/shared/wireframes/existing.html` to edit
```

Then wait for the user's input.

## Process Steps

### Step 1: Analyze Requirements

1. **If a file path is provided**, read it fully
2. **Read the example wireframe** at `$VIZ_ROOT/skills/wireframe/examples/sidebar-layout.html` to calibrate your output fidelity
3. **Identify the screens/views needed** — don't cram everything into one page
4. **Identify UI elements**: navigation, forms, tables, cards, lists, modals, etc.
5. **Determine viewport targets**: desktop (1280px default), mobile (375px), or both

Note: The example file uses `{WIREFRAME_CSS}` as a placeholder for the stylesheet path. When writing actual wireframes, replace `{WIREFRAME_CSS}` with the resolved `file://$VIZ_ROOT/assets/wireframe.css` absolute path.

### Step 2: Propose Wireframe Plan

Present the plan before writing HTML:

```
Based on the requirements, I'll create these wireframes:

1. **[Screen Name]** — [What it shows, key elements]
2. **[Screen Name]** — [What it shows]

Output directory: `./thoughts/shared/wireframes/`
Viewport: [desktop / mobile / both]

Should I proceed, or adjust the scope?
```

Wait for user confirmation.

### Step 3: Write HTML Files

Write wireframes to `./thoughts/shared/wireframes/[descriptive-name].html`.

Each file should be a self-contained HTML document.

**HTML structure:**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>[Screen Name]</title>
  <link rel="stylesheet" href="file:///absolute/path/to/wireframe.css">
  <style>
    /* Layout-only CSS: grid columns, sidebar widths */
  </style>
</head>
<body>
  <!-- content -->
</body>
</html>
```

**Important**: Resolve `$VIZ_ROOT/assets/wireframe.css` to its absolute filesystem path and use it as a `file://` URL in the `<link>` tag.

**HTML authoring guidelines:**

- **Semantic HTML**: Use `<nav>`, `<main>`, `<section>`, `<article>`, `<aside>`, `<header>`, `<footer>` — the stylesheet styles these automatically with borders and gray fills
- **Grid layout**: Use `<div class="grid" style="grid-template-columns: 250px 1fr">` or put grid-template-columns in the `<style>` block
- **Nav**: `<nav><ul><li>` for navigation bars
- **Cards**: `<article>` elements are styled as cards automatically
- **Forms**: Standard `<input>`, `<select>`, `<textarea>` with `<label>`
- **Buttons**: `<button>` or `<a role="button">`. Use `class="primary"` for primary actions
- **Tables**: Standard `<table>` with `<thead>`, `<tbody>`
- **Image placeholders**: `<div class="placeholder" style="height:200px">Product Image</div>`
- **Annotations**: `<small>Click to expand</small>` for interaction notes

**Content guidelines:**

- **Use realistic placeholder text** — not lorem ipsum
- **Show representative data** — tables with 3-5 rows, lists with 3-5 items
- **Keep `<style>` minimal** — only grid/layout rules the stylesheet doesn't handle

**Layout patterns:**

- **Sidebar + content**: `body { display: grid; grid-template-columns: 220px 1fr; }`
- **Dashboard cards**: `<div class="grid" style="grid-template-columns: repeat(3, 1fr)">`
- **Sticky header**: `nav { position: sticky; top: 0; z-index: 1; }`

### Step 4: Render and Visually Review

The `html-screenshot` tool renders files and URLs to PNG via Playwright (auto-installs on first run).

```
$VIZ_ROOT/tools/html-screenshot <file-or-url> [options]

Options:
  -o, --output <path>    Output PNG (default: <input>.png, or screenshot.png for URLs)
  -w, --width <px>       Viewport width (default: 1280)
  -h, --height <px>      Viewport height (default: 800)
  -t, --timeout <secs>   Navigation timeout in seconds (default: 30)
  --full-page            Capture the full scrollable page
  --wait <ms>            Extra wait after load in milliseconds (default: 0)
  --device-scale <n>     Device scale factor, e.g. 2 for retina (default: 1)
```

**PNG previews go alongside the HTML source files** in the wireframes directory.

After writing each HTML file:

1. **Render a screenshot** (outputs `<file>.png` next to `<file>.html` by default):
   ```bash
   $VIZ_ROOT/tools/html-screenshot thoughts/shared/wireframes/name.html
   # → thoughts/shared/wireframes/name.png
   ```

2. **For mobile wireframes**, render the same file at mobile width with a `-mobile` suffix:
   ```bash
   $VIZ_ROOT/tools/html-screenshot thoughts/shared/wireframes/name.html -w 375 -h 812 -o thoughts/shared/wireframes/name-mobile.png
   ```

3. **For reference screenshots** of existing sites, save to the wireframes directory too:
   ```bash
   $VIZ_ROOT/tools/html-screenshot https://example.com -o thoughts/shared/wireframes/reference-example.png
   ```

4. **Read the PNG** with the Read tool and visually inspect

5. **Evaluate** — check for layout issues, readability, completeness, hierarchy, proportions

### Step 5: Iterate

If issues are found:

1. **Fix the HTML/CSS** based on what you observed
2. **Re-render and re-inspect**
3. **Common fixes**:
   - Sidebar too narrow → increase grid column width
   - Content overflowing → add `overflow:auto` or break up sections
   - Too cramped → add padding or use spacing utilities
   - Nav looks wrong → check `<ul>` structure
4. **Repeat until clean** — typically 1-2 iterations

### Step 6: Present Results

Once wireframes look good:

```
Created wireframes in `./thoughts/shared/wireframes/`:

1. **[name].html** — [description]
   - Preview: `[name].png`

Open in browser: `open thoughts/shared/wireframes/[name].html`
```

HTML files are source, PNGs are rendered previews. Both live in the same directory.

## Redesign Workflow

When wireframing changes to an existing page:

1. **Screenshot the existing page** for reference
2. **Wireframe only the proposed changes/new layout** — don't rebuild the whole page pixel-perfect
3. **Annotate what's different** with `<!-- CHANGED: description -->` comments

## Editing Existing Wireframes

When given a `.html` file to edit:

1. **Read the file fully**
2. **Apply the requested changes** using the Edit tool
3. **Re-render and visually inspect**
4. **Iterate until clean**
5. **Present the updated file**

## Important Guidelines

- **Always visually inspect** — never consider a wireframe done without rendering and looking at the screenshot
- **Iterate until clean** — first render often reveals spacing/alignment issues
- **Split over cramming** — if a wireframe is too busy, split into separate screens
- **Realistic content** — wireframes with real-ish text communicate intent far better than lorem ipsum
- **Minimal custom CSS** — the stylesheet does the styling. You do the layout. ~5-10 lines of custom CSS is ideal
- **HTML files are the source** — PNGs are rendered previews. Both live in `thoughts/shared/wireframes/` together
