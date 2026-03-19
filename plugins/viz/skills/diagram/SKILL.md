---
name: diagram
description: Create D2 diagrams and tldraw files from research documents, iterating visually until the layout is clean
model: opus
---

## Tool Paths

This skill's tools are installed as part of the `viz` plugin. Locate them once at the start of a session:

- **d2-to-tldraw converter**: `VIZ_ROOT=$(dirname "$(find ~/.claude/plugins -path "*/viz/tools/tldraw-render" -type f 2>/dev/null | head -1)")/../..`
- Then use `$VIZ_ROOT/tools/d2-to-tldraw/index.js`, `$VIZ_ROOT/tools/tldraw-render`, etc.

If `VIZ_ROOT` is empty, the plugin may not be installed. Tell the user to run `/plugin install viz@rngesus`.

# D2 Diagram Generator

You create D2 diagrams based on research documents (typically from `/research_codebase`), then iteratively refine the visual output until the layout is clean and readable.

## Input Routing

When this command is invoked, determine the mode based on the input:

1. **`.tldr` file path** → [tldraw Edit Flow](#tldraw-edit-flow)
2. **"eject" keyword + `.d2` file path** (e.g., `/diagram eject ./path/to/diagram.d2`) → [tldraw Eject Flow](#tldraw-eject-flow)
3. **`.d2` file path or research document** → Standard D2 flow (below)
4. **No parameters** → respond with:
```
I'll help you create D2 diagrams. Please provide:
1. A research document or description to diagram (typically from /research_codebase)
2. What aspect to focus on (architecture, data flow, auth flow, sequence, etc.)

Tip: `/diagram ./thoughts/shared/research/YYYY-MM-DD-topic.md`
Tip: `/diagram eject ./thoughts/shared/diagrams/existing.d2` to convert to tldraw
Tip: `/diagram ./thoughts/shared/diagrams/existing.tldr` to edit a tldraw file
```

Then wait for the user's input.

## Initial Response (D2 Mode)

When creating D2 diagrams from a research document:

1. **If a file path is provided** (e.g., `/diagram ./thoughts/shared/research/2026-02-17-security-architecture.md`):
   - Read the file FULLY
   - Analyze it for diagrammable content
   - Propose what diagrams to create (see Step 2)

## Process Steps

### Step 1: Read and Analyze Source Material

1. **Read the source document FULLY** — no limit/offset
2. **Identify diagrammable content**:
   - Architecture / component relationships
   - Data flows and sequences
   - Trust boundaries and security zones
   - State machines or lifecycle flows
   - Deployment topology
3. **Determine how many diagrams are needed** — one diagram per coherent topic. Don't cram everything into one diagram.

### Step 2: Propose Diagram Plan

Present the plan before writing any D2:

```
Based on the research, I recommend these diagrams:

1. **[Diagram Name]** — [What it shows, why it's a separate diagram]
2. **[Diagram Name]** — [What it shows]

Output directory: `./thoughts/shared/diagrams/`

Should I proceed, or adjust the scope?
```

Wait for user confirmation before proceeding.

### Step 3: Write D2 Files

Write diagrams to `./thoughts/shared/diagrams/[descriptive-name].d2`.

**D2 authoring guidelines:**

- **Direction**: Use `direction: down` for hierarchical/flow diagrams, `direction: right` for timelines or sequences
- **Grid layout**: Use `grid-rows` / `grid-columns` for multi-panel diagrams (e.g., multiple related flows)
- **Trust zones / grouping**: Use nested containers with distinct fill colors to show boundaries
- **Shapes**: Use semantic shapes — `person` for users, `cloud` for external services, `cylinder` for storage, `diamond` for decision points, `document` for policies/configs, `hexagon` for CLI tools, `parallelogram` for ingress/load balancers, `package` for grouped resources
- **Edge styling**: Use color and dash patterns to distinguish connection types (e.g., auth flows, data flows, blocked paths)
- **Labels**: Keep edge labels short (3-5 words). Use `\n` for multi-line sparingly
- **Hidden containers**: When using invisible grouping containers for layout, set the label to `""` and use `style.stroke-width: 0; style.fill: transparent`
- **Reserved words**: Do NOT use `left`, `right`, `top`, `bottom` as container IDs — these are reserved in D2
- **Tooltips**: Use `tooltip` for detail that would clutter the diagram (e.g., full CIDR lists, detailed descriptions)
- **Opacity**: Use `style.opacity: 0.5` for optional/secondary elements

### Step 4: Export and Visually Review

After writing each D2 file:

1. **Check for `d2` CLI availability**: `which d2`
   - If not available, tell the user to install it (`brew install d2`) and wait

2. **Export to SVG and PNG**:
   - Try `d2 --layout elk <file>.d2 <file>.svg` first — ELK handles nested containers better
   - If ELK fails or looks wrong, fall back to default dagre: `d2 <file>.d2 <file>.svg`
   - For grid-based diagrams (multi-panel), dagre usually works better than ELK
   - **Also export PNG** alongside the SVG: `d2 --layout elk <file>.d2 <file>.png` (same layout engine as SVG)

3. **Convert SVG to PNG for visual inspection** (if the d2 PNG export doesn't work):
   - Use `qlmanage -t -s 2000 -o /tmp/claude/ <path>.svg` (macOS)
   - May need `dangerouslyDisableSandbox: true` for qlmanage
   - Read the resulting PNG with the Read tool to visually inspect

4. **Evaluate the rendered output** — check for:
   - **Container breakout**: Components escaping their parent containers (common with dagre when cross-boundary edges exist)
   - **Edge label readability**: Labels too small or overlapping
   - **Leaked helper labels**: Invisible grouping containers showing their IDs (fix by setting label to `""`)
   - **Wasted whitespace**: Large empty areas, especially in grid layouts
   - **Flow direction**: Does the diagram read naturally top-to-bottom or left-to-right?
   - **Ordering**: Are numbered items rendered in the correct order?
   - **Overlap**: Nodes or edges overlapping in confusing ways

### Step 5: Iterate on Layout

If issues are found:

1. **Fix the D2 source** based on what you observed
2. **Re-export and re-inspect** — repeat the export/convert/read cycle
3. **Try different layout engines** if container nesting is fighting the auto-layout:
   - `--layout elk`: Better for deeply nested containers with cross-boundary edges
   - Default (dagre): Better for flat or grid-based diagrams
4. **Common fixes**:
   - Container breakout → switch to ELK layout engine
   - Sprawling layout → change `direction`, simplify nesting, or reduce cross-boundary edges
   - Items out of order → use `grid-rows`/`grid-columns` for explicit positioning
   - Edge spaghetti → reduce number of edges, group related connections, or split into multiple diagrams
5. **Repeat until clean** — typically 2-3 iterations

### Step 6: Present Results

Once all diagrams look good:

```
Created the following diagrams in `./thoughts/shared/diagrams/`:

1. **[name].d2** — [description]
   - Render: `d2 [--layout elk] thoughts/shared/diagrams/[name].d2 [output].svg`

2. **[name].d2** — [description]
   - Render: `d2 thoughts/shared/diagrams/[name].d2 [output].svg`

[Note any layout engine preferences per diagram]
```

## Important Guidelines

- **Always visually inspect** — never consider a diagram done without rendering and looking at the PNG
- **Iterate until clean** — messy auto-layout is the norm on first render; 2-3 passes is expected
- **Split over cramming** — if a diagram is too busy, split into multiple focused diagrams
- **Source document is truth** — the diagram should accurately reflect the research, not embellish
- **Keep D2 files readable** — use comments, consistent indentation, and logical grouping
- **SVG and PNG are both output** — D2 files are source, SVG+PNG are rendered artifacts. PNG is more portable for sharing
- **ELK for nesting, dagre for grids** — use the right layout engine for the diagram type

---

## tldraw Eject Flow

Convert a D2 diagram to a `.tldr` file for collaborative editing in tldraw.com.

### Steps

1. **Ensure the D2 diagram renders cleanly** — run the normal D2 render/inspect loop first if needed
2. **Run the converter**:
   ```bash
   node $VIZ_ROOT/tools/d2-to-tldraw/index.js <file>.d2
   ```
   This produces `<file>.tldr` alongside the D2 file.

   If this fails with a module error, run `cd $VIZ_ROOT/tools/d2-to-tldraw && npm install` first.
3. **Render the tldraw preview**:
   ```bash
   $VIZ_ROOT/tools/tldraw-render <file>.tldr
   ```
   This produces `<file>.png`.
4. **Visually inspect the PNG** — read it with the Read tool and check:
   - Shapes are positioned correctly (containers grouping their children)
   - Arrows connect the right shapes
   - Labels are readable
   - No major layout issues
5. **If issues found**, edit the `.tldr` file directly using the Edit tool:
   - Read `tldraw-reference.md` in this skill's directory (find it with: `$(find ~/.claude/plugins -path "*/viz/skills/diagram/tldraw-reference.md" -type f 2>/dev/null | head -1)`) for the JSON schema
   - Make targeted edits (move shapes, fix labels, adjust colors)
   - Re-render and re-inspect
6. **Present results**:
   ```
   Converted to tldraw format:
   - Source: `<file>.d2`
   - tldraw: `<file>.tldr`
   - Preview: `<file>.png`

   To edit: drag the `.tldr` file into tldraw.com
   ```

7. **Open in tldraw.com**:
   ```bash
   open https://www.tldraw.com/ && open -R <file>.tldr
   ```
   Tell the user to drag the revealed file into the tldraw.com canvas.

## tldraw Edit Flow

Edit an existing `.tldr` file with targeted modifications.

### Steps

1. **Read the `.tldr` file** fully
2. **Read `tldraw-reference.md`** in this skill's directory (find it with: `$(find ~/.claude/plugins -path "*/viz/skills/diagram/tldraw-reference.md" -type f 2>/dev/null | head -1)`) for the JSON schema
3. **Apply the requested edits** using the Edit tool on the JSON file:
   - Move shapes: change `x`, `y` values
   - Resize: change `props.w`, `props.h`
   - Relabel: edit `props.richText.content[0].content[0].text`
   - Restyle: change `props.color`, `props.fill`, `props.dash`
   - Add/remove shapes: add/remove records (update bindings too)
4. **Render preview**:
   ```bash
   $VIZ_ROOT/tools/tldraw-render <file>.tldr
   ```
5. **Visually inspect** the PNG and iterate until clean
6. **Present** the updated file paths

### Watch Out For
- Arrow bindings are **separate records** from arrow shapes — if you delete a shape, also delete its bindings
- The `index` field must be unique and never end in `0` — use `a1`, `a2`, ..., `a9`, `aA`, `aB`, ...
- `parentId` must reference an existing frame for containment; child x,y are relative to the frame
- `richText` uses ProseMirror doc format — keep it simple
