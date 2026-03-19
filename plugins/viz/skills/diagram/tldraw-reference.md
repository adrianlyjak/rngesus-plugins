# tldraw .tldr Format Reference

Quick reference for reading and editing `.tldr` files. The format is JSON with shape records.

## File Structure

```json
{
  "tldrawFileFormatVersion": 1,
  "schema": {
    "schemaVersion": 2,
    "sequences": {
      "com.tldraw.store": 5,
      "com.tldraw.shape": 4,
      "com.tldraw.shape.arrow": 8,
      "com.tldraw.shape.frame": 1,
      "com.tldraw.shape.geo": 11,
      "com.tldraw.shape.text": 4,
      "com.tldraw.binding.arrow": 1
    }
  },
  "records": [ ... ]
}
```

## Record Types

### Geo Shape (rectangle, diamond, hexagon, cloud, ellipse, etc.)

```json
{
  "typeName": "shape", "id": "shape:UNIQUE", "type": "geo",
  "x": 100, "y": 100, "rotation": 0, "index": "a1",
  "parentId": "page:page1", "isLocked": false, "opacity": 1, "meta": {},
  "props": {
    "geo": "rectangle",
    "w": 200, "h": 120,
    "color": "blue", "fill": "solid", "dash": "solid",
    "size": "m", "font": "sans",
    "align": "middle", "verticalAlign": "middle",
    "labelColor": "black", "url": "", "growY": 0, "scale": 1,
    "richText": { "type": "doc", "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Label" }] }] }
  }
}
```

**`geo` values:** `rectangle`, `ellipse`, `triangle`, `diamond`, `pentagon`, `hexagon`, `octagon`, `star`, `rhombus`, `oval`, `trapezoid`, `cloud`, `heart`, `x-box`, `check-box`, `arrow-right`, `arrow-left`, `arrow-up`, `arrow-down`

### Frame (container)

Children use the frame's `id` as their `parentId`. Child x,y are relative to frame origin.

```json
{
  "typeName": "shape", "id": "shape:frame1", "type": "frame",
  "x": 50, "y": 50, "rotation": 0, "index": "a1",
  "parentId": "page:page1", "isLocked": false, "opacity": 1, "meta": {},
  "props": { "w": 800, "h": 600, "name": "Container Name", "color": "black" }
}
```

### Arrow

```json
{
  "typeName": "shape", "id": "shape:arrow1", "type": "arrow",
  "x": 0, "y": 0, "rotation": 0, "index": "a1",
  "parentId": "page:page1", "isLocked": false, "opacity": 1, "meta": {},
  "props": {
    "kind": "elbow",
    "color": "black", "labelColor": "black",
    "fill": "none", "dash": "solid", "size": "m",
    "arrowheadStart": "none", "arrowheadEnd": "arrow",
    "font": "sans",
    "start": { "x": 0, "y": 0 }, "end": { "x": 200, "y": 100 },
    "bend": 0, "labelPosition": 0.5, "scale": 1, "elbowMidPoint": 0.5,
    "richText": { "type": "doc", "content": [{ "type": "paragraph" }] }
  }
}
```

`kind`: `"arc"` (curved/straight) or `"elbow"` (right-angle). When bound, tldraw recalculates start/end.

### Arrow Binding (connects arrow endpoint to a shape)

Two bindings per arrow (start + end). `fromId` is always the arrow.

```json
{
  "typeName": "binding", "id": "binding:b1", "type": "arrow",
  "fromId": "shape:arrow1", "toId": "shape:targetShape",
  "meta": {},
  "props": {
    "terminal": "start",
    "normalizedAnchor": { "x": 0.5, "y": 0.5 },
    "isExact": false, "isPrecise": false, "snap": "none"
  }
}
```

## Style Values

| Property | Values |
|----------|--------|
| `color`, `labelColor` | `black`, `grey`, `white`, `red`, `light-red`, `orange`, `yellow`, `green`, `light-green`, `blue`, `light-blue`, `violet`, `light-violet` |
| `fill` | `none`, `semi`, `solid`, `pattern` |
| `dash` | `draw`, `solid`, `dashed`, `dotted` |
| `size` | `s`, `m`, `l`, `xl` |
| `font` | `draw`, `sans`, `serif`, `mono` |
| `arrowheadStart/End` | `none`, `arrow`, `triangle`, `square`, `dot`, `pipe`, `bar` |

## Index Field

Lexicographically sortable string for z-ordering. Use `a1`, `a2`, ..., `a9`, `aA`, `aB`, ... Never end with `0`.

## richText Format (ProseMirror)

Empty: `{ "type": "doc", "content": [{ "type": "paragraph" }] }`
With text: `{ "type": "doc", "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Hello" }] }] }`

## Common Edit Patterns

**Move shape:** Change `x` and `y` values.
**Resize shape:** Change `props.w` and `props.h`.
**Relabel:** Edit `props.richText.content[0].content[0].text`.
**Restyle:** Change `props.color`, `props.fill`, `props.dash`.
**Reparent:** Change `parentId` and adjust x,y to be relative to new parent.
**Add shape:** Insert a new record with unique `id` and `index`.
**Delete shape:** Remove the record AND any bindings referencing it.
**Recolor arrow:** Change `props.color` on the arrow shape record.
