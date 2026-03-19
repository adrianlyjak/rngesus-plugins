import { readFileSync, writeFileSync } from "fs";
import { execSync } from "child_process";
import { load } from "cheerio";
import { basename, dirname, join } from "path";

// --- tldraw color mapping ---
const TLDRAW_COLORS = {
  black: [0, 0, 0],
  grey: [128, 128, 128],
  white: [255, 255, 255],
  red: [200, 40, 40],
  "light-red": [255, 100, 100],
  orange: [255, 150, 50],
  yellow: [255, 220, 50],
  green: [0, 150, 50],
  "light-green": [100, 200, 100],
  blue: [30, 50, 180],
  "light-blue": [100, 150, 255],
  violet: [100, 50, 180],
  "light-violet": [180, 130, 255],
};

function hexToRgb(hex) {
  hex = hex.replace("#", "");
  if (hex.length === 3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
  return [parseInt(hex.slice(0,2),16), parseInt(hex.slice(2,4),16), parseInt(hex.slice(4,6),16)];
}

function colorDist(a, b) {
  return Math.sqrt((a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2);
}

function nearestTldrawColor(hex) {
  if (!hex) return "black";
  const rgb = hexToRgb(hex);
  let best = "black", bestDist = Infinity;
  for (const [name, c] of Object.entries(TLDRAW_COLORS)) {
    const d = colorDist(rgb, c);
    if (d < bestDist) { bestDist = d; best = name; }
  }
  return best;
}

// --- ID generators ---
let shapeCounter = 0;
let bindingCounter = 0;
function newShapeId() { return `shape:s${++shapeCounter}`; }
function newBindingId() { return `binding:b${++bindingCounter}`; }

// --- Index generation ---
// tldraw fractional indices must not end in '0' (except 'a0').
// Use base-62 encoding: digits 1-9, then A-Z, then a-z (skipping 0).
const INDEX_CHARS = '123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
let indexCounter = 0;
function nextIndex() {
  indexCounter++;
  // Encode counter as base-62 string prefixed with 'a'
  let n = indexCounter;
  let s = '';
  while (n > 0) {
    s = INDEX_CHARS[(n - 1) % INDEX_CHARS.length] + s;
    n = Math.floor((n - 1) / INDEX_CHARS.length);
  }
  return 'a' + s;
}

// --- Rich text helpers ---
function richText(label) {
  if (!label) return { type: "doc", content: [{ type: "paragraph" }] };
  return { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: label }] }] };
}

// --- Detect geo type from path d attribute ---
function detectGeo(d) {
  // Count distinct points by parsing M, L, H, V, Z commands (ignoring curves)
  const commands = d.match(/[MLHVCSQTAZ]/gi) || [];
  const lineCommands = commands.filter(c => /[MLHV]/i.test(c));

  // Count curves
  const curveCommands = commands.filter(c => /[CSQT]/i.test(c));

  if (curveCommands.length > 6) return "cloud";
  if (curveCommands.length >= 3 && lineCommands.length <= 6) return "ellipse"; // person-like

  // Extract points for polygon detection
  const points = [];
  const numRegex = /(-?\d+(?:\.\d+)?)/g;
  let m;
  // Simple: count L/M segments to determine polygon vertex count
  const segments = d.split(/[MLHVZ]/i).filter(s => s.trim());

  if (lineCommands.length === 7 && curveCommands.length === 0) return "hexagon"; // 6 vertices + close
  if (lineCommands.length === 6 && curveCommands.length === 0) return "hexagon";
  if (lineCommands.length === 5 && curveCommands.length === 0) {
    // Could be diamond (4 vertices) or parallelogram/trapezoid
    // Check if it looks like a diamond: symmetric around center
    return "diamond";
  }
  if (lineCommands.length === 4 && curveCommands.length === 0) return "diamond";

  return "rectangle";
}

// --- Bounding box from path ---
function pathBoundingBox(d) {
  const nums = [];
  const re = /(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)/g;
  // Extract coordinate pairs - parse more carefully
  const allNums = d.match(/-?\d+(?:\.\d+)?/g) || [];
  // For M x y, L x y patterns, coords come in pairs after command letters
  let xs = [], ys = [];
  let i = 0;
  const tokens = d.replace(/([MLHVCSQTAZ])/gi, ' $1 ').trim().split(/\s+/);
  let cmd = '';
  let ti = 0;
  while (ti < tokens.length) {
    const t = tokens[ti];
    if (/^[MLHVCSQTAZ]$/i.test(t)) {
      cmd = t.toUpperCase();
      ti++;
      continue;
    }
    const val = parseFloat(t);
    if (isNaN(val)) { ti++; continue; }
    if (cmd === 'H') { xs.push(val); ti++; }
    else if (cmd === 'V') { ys.push(val); ti++; }
    else if (cmd === 'Z') { ti++; }
    else {
      // M, L, C, S, Q, T - read x,y pairs
      xs.push(val);
      if (ti+1 < tokens.length) {
        const val2 = parseFloat(tokens[ti+1]);
        if (!isNaN(val2)) { ys.push(val2); ti += 2; }
        else ti++;
      } else ti++;
    }
  }
  if (xs.length === 0 || ys.length === 0) return { x: 0, y: 0, w: 100, h: 50 };
  return {
    x: Math.min(...xs),
    y: Math.min(...ys),
    w: Math.max(...xs) - Math.min(...xs),
    h: Math.max(...ys) - Math.min(...ys),
  };
}

// --- Parse edge class to extract source, target ---
function parseEdgeClass(decoded) {
  // Patterns:
  // (source -> target)[N]
  // prefix.(source -> target)[N]
  // Replace &gt; with >
  decoded = decoded.replace(/&gt;/g, '>');

  const m = decoded.match(/^(?:(.+?)\.\()?(?:\()?(.+?)\s*->\s*(.+?)\)\[(\d+)\]$/);
  if (!m) return null;

  const prefix = m[1] || '';
  let source = m[2].trim();
  let target = m[3].trim();

  if (prefix) {
    source = `${prefix}.${source}`;
    target = `${prefix}.${target}`;
  }

  return { source, target };
}

// --- Main ---
const args = process.argv.slice(2);
if (args.length < 1) {
  console.error("Usage: node index.js <input.d2|input.svg> [output.tldr]");
  process.exit(1);
}

let inputPath = args[0];
let outputPath = args[1];

// Determine SVG path
let svgPath;
if (inputPath.endsWith(".d2")) {
  svgPath = "/tmp/d2-to-tldraw-temp.svg";
  console.log(`Running d2 on ${inputPath}...`);
  execSync(`d2 --layout elk "${inputPath}" "${svgPath}"`, { stdio: "inherit" });
  if (!outputPath) outputPath = inputPath.replace(/\.d2$/, ".tldr");
} else if (inputPath.endsWith(".svg")) {
  svgPath = inputPath;
  if (!outputPath) outputPath = inputPath.replace(/\.svg$/, ".tldr");
} else {
  console.error("Input must be .d2 or .svg");
  process.exit(1);
}

const svgContent = readFileSync(svgPath, "utf-8");
const $ = load(svgContent, { xmlMode: true });

// --- Pass 1: Collect all D2 elements ---
const d2Elements = []; // { key, type: 'shape'|'edge', el }

$("g[class]").each((_, el) => {
  const cls = $(el).attr("class");
  if (!cls || cls === "shape" || cls === "connection") return;
  // Skip non-base64 classes
  if (/^[a-z-]+$/.test(cls) && !cls.includes("=")) return; // e.g. "shape", "text-bold"
  if (/^(text|fill|stroke|d2-)/.test(cls)) return;

  let decoded;
  try {
    decoded = Buffer.from(cls, "base64").toString("utf-8");
  } catch { return; }

  // Verify it decoded to something sensible
  if (!decoded || decoded.includes('\x00')) return;

  // Check if edge
  const isEdge = decoded.includes('->') || decoded.includes('-&gt;');

  d2Elements.push({ key: decoded, b64class: cls, type: isEdge ? 'edge' : 'shape', el: $(el) });
});

// --- Pass 2: Determine containers vs leaves ---
const shapeElements = d2Elements.filter(e => e.type === 'shape');
const edgeElements = d2Elements.filter(e => e.type === 'edge');

const shapeKeys = new Set(shapeElements.map(e => e.key));

// A key is a container if another key starts with it + "."
const containerKeys = new Set();
for (const k of shapeKeys) {
  for (const k2 of shapeKeys) {
    if (k2 !== k && k2.startsWith(k + '.')) {
      containerKeys.add(k);
      break;
    }
  }
}

// Skip "title" element
const filteredShapes = shapeElements.filter(e => e.key !== 'title');

// --- Pass 3: Extract shape info ---
const shapeInfos = []; // { key, id, isContainer, x, y, w, h, label, color, fillColor, parentKey, geo }

for (const elem of filteredShapes) {
  const { key, el } = elem;
  const isContainer = containerKeys.has(key);

  // Get geometry
  const shapeG = el.find("g.shape");
  const rect = shapeG.find("rect");
  const path = shapeG.find("path");

  let x, y, w, h, geo, strokeColor, fillColor, dashStyle;

  if (rect.length) {
    x = parseFloat(rect.attr("x"));
    y = parseFloat(rect.attr("y"));
    w = parseFloat(rect.attr("width"));
    h = parseFloat(rect.attr("height"));
    geo = "rectangle";
    strokeColor = rect.attr("stroke");
    fillColor = rect.attr("fill");
    const style = rect.attr("style") || "";
    dashStyle = style.includes("stroke-dasharray") ? "dashed" : "solid";
  } else if (path.length) {
    const d = path.attr("d");
    const bb = pathBoundingBox(d);
    x = bb.x; y = bb.y; w = bb.w; h = bb.h;
    geo = detectGeo(d);
    strokeColor = path.attr("stroke");
    fillColor = path.attr("fill");
    const style = path.attr("style") || "";
    dashStyle = style.includes("stroke-dasharray") ? "dashed" : "solid";
  } else {
    continue;
  }

  // Get label
  const textEl = el.children("text");
  const label = textEl.length ? textEl.first().text() : "";

  // Determine parent key (immediate parent container)
  let parentKey = null;
  let bestLen = 0;
  for (const ck of containerKeys) {
    if (key.startsWith(ck + '.') && ck.length > bestLen) {
      parentKey = ck;
      bestLen = ck.length;
    }
  }

  const id = newShapeId();

  shapeInfos.push({
    key, id, isContainer, x, y, w, h, label,
    strokeColor, fillColor, dashStyle,
    parentKey, geo,
  });
}

// --- Build key -> shapeInfo lookup ---
const keyToShape = new Map();
for (const s of shapeInfos) keyToShape.set(s.key, s);

// --- Pass 4: Build tldraw records ---
const records = [];

// Document record
records.push({
  typeName: "document",
  id: "document:document",
  gridSize: 10,
  name: "",
  meta: {},
});

// Page record
records.push({
  typeName: "page",
  id: "page:page1",
  name: "Page 1",
  index: "a1",
  meta: {},
});

// Create shape records
for (const s of shapeInfos) {
  let parentId = "page:page1";
  let relX = s.x, relY = s.y;

  if (s.parentKey && keyToShape.has(s.parentKey)) {
    const parent = keyToShape.get(s.parentKey);
    parentId = parent.id;
    // Compute relative coordinates - walk up the chain
    let px = 0, py = 0;
    let cur = s.parentKey;
    while (cur && keyToShape.has(cur)) {
      const p = keyToShape.get(cur);
      px += p.isContainer ? p.x : 0;
      py += p.isContainer ? p.y : 0;
      cur = p.parentKey;
    }
    // But we only need to subtract IMMEDIATE parent's absolute position
    // Actually for nested containers, each child is relative to immediate parent
    // The parent's x,y in the record is already relative to ITS parent
    // So we just subtract the immediate parent's absolute x,y
    relX = s.x - getAbsoluteX(s.parentKey);
    relY = s.y - getAbsoluteY(s.parentKey);
  }

  const color = nearestTldrawColor(s.strokeColor);

  if (s.isContainer) {
    // Frame
    records.push({
      typeName: "shape",
      id: s.id,
      type: "frame",
      x: relX,
      y: relY,
      rotation: 0,
      index: nextIndex(),
      parentId,
      isLocked: false,
      opacity: 1,
      meta: {},
      props: {
        w: s.w,
        h: s.h,
        name: s.label,
        color,
      },
    });
  } else {
    // Geo shape
    records.push({
      typeName: "shape",
      id: s.id,
      type: "geo",
      x: relX,
      y: relY,
      rotation: 0,
      index: nextIndex(),
      parentId,
      isLocked: false,
      opacity: 1,
      meta: {},
      props: {
        geo: s.geo,
        w: s.w,
        h: s.h,
        color,
        fill: "solid",
        dash: s.dashStyle || "solid",
        size: "m",
        font: "sans",
        align: "middle",
        verticalAlign: "middle",
        labelColor: "black",
        url: "",
        growY: 0,
        scale: 1,
        richText: richText(s.label),
      },
    });
  }
}

// Helper: get absolute x/y for a key (by walking up the container chain)
function getAbsoluteX(key) {
  const s = keyToShape.get(key);
  if (!s) return 0;
  return s.x; // x in shapeInfos is already absolute (from SVG)
}
function getAbsoluteY(key) {
  const s = keyToShape.get(key);
  if (!s) return 0;
  return s.y;
}

// --- Pass 5: Parse edges ---
let arrowCount = 0, bindingCount = 0;

for (const edge of edgeElements) {
  const { key, el } = edge;
  const decoded = key.replace(/&gt;/g, '>');
  const parsed = parseEdgeClass(decoded);
  if (!parsed) continue;

  const { source, target } = parsed;

  // Find the connection path
  const connPath = el.find("path.connection, path[class*='connection']");
  if (!connPath.length) continue;

  const d = connPath.attr("d");
  const style = connPath.attr("style") || "";
  const strokeColor = connPath.attr("stroke");
  const isDashed = style.includes("stroke-dasharray");

  // Extract first and last points from path
  const pointRegex = /(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)/g;
  const points = [];
  let pm;
  while ((pm = pointRegex.exec(d))) {
    points.push({ x: parseFloat(pm[1]), y: parseFloat(pm[2]) });
  }
  if (points.length < 2) continue;

  const startPt = points[0];
  const endPt = points[points.length - 1];

  // Get label
  const textEl = el.find("text");
  const label = textEl.length ? textEl.first().text() : "";

  const arrowId = newShapeId();
  const color = nearestTldrawColor(strokeColor);

  records.push({
    typeName: "shape",
    id: arrowId,
    type: "arrow",
    x: 0,
    y: 0,
    rotation: 0,
    index: nextIndex(),
    parentId: "page:page1",
    isLocked: false,
    opacity: 1,
    meta: {},
    props: {
      kind: "elbow",
      color,
      labelColor: "black",
      fill: "none",
      dash: isDashed ? "dashed" : "solid",
      size: "m",
      arrowheadStart: "none",
      arrowheadEnd: "arrow",
      font: "sans",
      start: { x: startPt.x, y: startPt.y },
      end: { x: endPt.x, y: endPt.y },
      bend: 0,
      labelPosition: 0.5,
      scale: 1,
      elbowMidPoint: 0.5,
      richText: richText(label),
    },
  });
  arrowCount++;

  // Create bindings if source/target shapes exist
  const sourceShape = keyToShape.get(source);
  const targetShape = keyToShape.get(target);

  if (sourceShape) {
    records.push({
      typeName: "binding",
      id: newBindingId(),
      type: "arrow",
      fromId: arrowId,
      toId: sourceShape.id,
      meta: {},
      props: {
        terminal: "start",
        normalizedAnchor: { x: 0.5, y: 0.5 },
        isExact: false,
        isPrecise: false,
        snap: "none",
      },
    });
    bindingCount++;
  }

  if (targetShape) {
    records.push({
      typeName: "binding",
      id: newBindingId(),
      type: "arrow",
      fromId: arrowId,
      toId: targetShape.id,
      meta: {},
      props: {
        terminal: "end",
        normalizedAnchor: { x: 0.5, y: 0.5 },
        isExact: false,
        isPrecise: false,
        snap: "none",
      },
    });
    bindingCount++;
  }
}

// --- Build output ---
const tldr = {
  tldrawFileFormatVersion: 1,
  schema: {
    schemaVersion: 2,
    sequences: {
      "com.tldraw.store": 5,
      "com.tldraw.shape": 4,
      "com.tldraw.shape.arrow": 8,
      "com.tldraw.shape.frame": 1,
      "com.tldraw.shape.geo": 11,
      "com.tldraw.shape.text": 4,
      "com.tldraw.binding.arrow": 1,
    },
  },
  records,
};

writeFileSync(outputPath, JSON.stringify(tldr, null, 2));

// Summary
const frames = shapeInfos.filter(s => s.isContainer).length;
const shapes = shapeInfos.filter(s => !s.isContainer).length;
console.log(`\nConverted to ${outputPath}`);
console.log(`  Frames: ${frames}`);
console.log(`  Shapes: ${shapes}`);
console.log(`  Arrows: ${arrowCount}`);
console.log(`  Bindings: ${bindingCount}`);
console.log(`  Total records: ${records.length}`);
