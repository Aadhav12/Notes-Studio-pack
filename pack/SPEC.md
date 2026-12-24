# Notes Studio: build spec

A desktop app for making explainer videos in code, in a hand-drawn "study notes" style. Scripts describe a video; the app shows a still of any moment while you write, and exports the finished video.

This spec is the brief. Read all of it before planning. Then propose a plan for Phase 0 and Phase 1 only, wait for approval, and build phase by phase. At the end of each phase, show screenshots of the app and the output, and list anything you changed from this spec and why.

---

## 1. Principles

1. **Built from scratch, not on a video framework.** Do not use Manim, Motion Canvas, Revideo, Remotion or any other library that does the whole video process. Libraries for single parts are fine (section 3). The timeline, scene model, renderer, components, builders, asset library, preview and app are ours.
2. **One renderer.** The same engine code draws the editor preview and every exported frame, so they can never disagree.
3. **Deterministic.** The same script always produces the same frames. Every bit of hand-drawn randomness comes from a seeded generator, keyed by the object, never from `Math.random()`.
4. **Everything is pen strokes.** Text, maths, diagrams and drawn assets are made of strokes with an order and a direction, so anything can be written on, traced or erased.
5. **One pen.** Every stroke is the same width: 0.078 × the body text size (section 9). Emphasis comes from colour or the highlighter, never from thicker lines.
6. **The app itself is in the same style** (section 10), built from the same design tokens as the videos.

---

## 2. Stack

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Desktop shell | Tauri 2 | Window, menus, file access, native dialogs, sidecar processes |
| App interface | React + TypeScript | Editor, preview pane, timeline strip, inspector, asset library, export dialog |
| Engine | TypeScript, runs in the web view | Scene model, timeline, evaluation at a time, pen renderer, components, builders |
| Heavy work | Rust (Tauri backend) | Project files, asset import processing, frame encoding through ffmpeg |
| Video scripts | TypeScript | Written by the user inside the app |

Monorepo layout (suggested, adjust if you have a better one):

```
apps/desktop/          Tauri + React app
packages/engine/       scene model, timeline, evaluation, renderer, pen
packages/strokefont/   stroke-font format, loader, interim adapter for outline fonts
packages/components/   video component library
packages/builders/     equation, graph, chemistry, ...
packages/ui/           the app's own controls, in the Notes Kit style
packages/tokens/       design tokens (generated from design/tokens.json)
assets/fonts/          Notes Hand and Notes Caps, all weights
design/                tokens and the Notes Kit reference implementation
reference/             earlier prototypes, for reading only
tools/                 scripts (font builder, token generator)
```

---

## 3. Allowed libraries (one job each)

| Part | Library |
| --- | --- |
| Code editor | Monaco |
| Text shaping (accents, Tamil, ligatures) | HarfBuzz compiled to WebAssembly (harfbuzzjs) or rustybuzz on the Rust side |
| Maths layout | KaTeX, for layout only: we read the positioned boxes and draw them ourselves |
| Molecule 2D coordinates | RDKit, WebAssembly build |
| Box-and-arrow layout | ELK (elkjs) |
| Maps | Natural Earth data with d3-geo projections |
| Image import | OpenCV (Rust bindings or WASM) for edges and regions; a segmentation model through ONNX Runtime |
| Narration timestamps | Whisper, run locally (disabled for now) |
| Encoding | ffmpeg, bundled as a Tauri sidecar |

Anything else: ask first. Wrap each library behind a small interface of ours, so it can be swapped without touching scripts.

---

## 4. Engine

### 4.1 Scene model
- A tree of nodes. Each node has a transform (position, rotation, scale, anchor), opacity, colour role (`text`, `ink`, `tint`, `quiet`, `rule`), a seed and a stable id.
- Node kinds at minimum: group, pen path, text, image, mask, and component instances.
- Positions are in scene units on a 1920 × 1080 canvas, origin at the top left. Expose helpers for layout: align, distribute, stack, grid, next-to.

### 4.2 Timeline
- Running a script **describes** the video and builds a timeline; nothing is drawn while it runs. Running must be fast (well under 100 ms for a 5-minute video), because the script re-runs on every edit.
- Each timeline entry: start, duration, target node, property or effect, easing, and the **source location** (file, line, column) of the call that made it.
- Composition: sequence, parallel (`all`), stagger, wait, wait-for-beat (narration marker), and loops.
- **Evaluation is a pure function of time**: `stateAt(t)` returns every node's properties at time t without replaying earlier frames. This is what makes the still preview and parallel export cheap.
- Capture source locations by passing them in at compile time (an esbuild or SWC transform that adds a location argument to API calls) rather than parsing stack traces.

### 4.3 Rendering
- Canvas 2D in the web view for both preview and export. Keep the renderer behind an interface so a WebGL or Skia backend can be added later.
- Pen strokes: centre-line paths drawn with round caps and joins at the one pen width, with a small seeded wobble and optional speed variation.
- Write-on: a stroke appears along its length over time; a glyph's strokes appear in order; a word's glyphs in order; pen lifts take a short pause.
- Effects: write-on, erase (reverse), highlighter swipe behind text, fade, move, morph between two stroke sets, and the image reveals in section 7.

### 4.4 Authoring API (sketch, refine it)

```ts
import { scene, text, title, highlight, arrow, eq, graph, molecule, asset, beat } from "@notes/studio";

export default scene("Mirror molecules", function* (s) {
  const t = s.add(title("Mirror molecules", { at: [160, 140] }));
  yield* t.write(1.2);

  const m = s.add(molecule("CC(O)CC", { at: [520, 560], label: "butan-2-ol" }));
  yield* m.draw(2);

  yield* beat("chiral");                    // waits for the word in the narration
  yield* highlight(m.atom(1), { pen: "magenta" }).swipe(0.4);

  const e = s.add(eq(String.raw`[\alpha] = \frac{\alpha}{l \times c}`, { at: [1200, 520] }));
  yield* e.write(1.5);

  const p = s.add(asset("pasteur-portrait").place([1500, 300], { width: 320 }));
  yield* p.reveal("diagonal", 1.5);
});
```

Clicking any line in the editor shows the frame at the moment that line's animation ends.

---

## 5. Components

- A component is a typed function: props in, a node tree plus its own entrance and exit animations out.
- **Composition**: components are made by nesting other components. A Callout, for example, is a pen box, a title, body text and a highlighter swipe, with a timing pattern.
- **Save as component**: select several nodes in the preview, choose "Save as component", and the app writes a new component file with props for the parts that vary.
- Every component has a typed props interface, a short README, and a preview still that the library panel shows.
- Starting library: port the 33 Notes Kit components in `design/notes-kit/` (section titles, key numbers, callouts, highlights, dividers, label arrows, step lists, definition lists, bullets, checklists, compare, data table, progress bar, ring, step tracker, rating, status tags, bar, dot stack, line and pie charts, split bar, number line, timeline, flow steps, cycle, equation, reaction, tetrahedral centre, mirror pair, skeletal formula, flashcard, quiz). Their pen-drawing helpers are in `design/notes-kit/bundle.js`; reuse the drawing logic, not the HTML-string output.

---

## 6. Builders

Builders turn a short description into ordinary components, so their output animates and composes like anything else.

| Builder | Input | Output |
| --- | --- | --- |
| Equation | LaTeX | KaTeX layout, every symbol drawn as pen strokes, written in reading order (numerator before bar, root sign before radicand, operator before limits). Morph between equations by matching symbols. |
| Graph | axes, functions, points, regions | Axes with ticks and labels, sampled curves, shading, intercepts and dotted guide lines; every parameter animatable, so a curve can shift and the new equilibrium appear. |
| Chemistry, skeletal | SMILES | RDKit coordinates, bonds as pen lines at the right angles, wedge and hashed bonds, labels for heteroatoms; atoms and bonds addressable by index or label. |
| Chemistry, Lewis | formula or SMILES | Atoms, bonds, lone pairs as dots, charges and brackets, laid out by electron counting. |
| Mechanism arrows | references to atoms, bonds, lone pairs | Curly and fish-hook arrows that route around the structure. |

Later (design for them now, build after Phase 6): timelines with lanes, box-and-arrow diagrams (ELK), maps (Natural Earth), circuits, quantum circuits, Young diagrams, Argand diagrams with contours, payoff diagrams.

---

## 7. Asset library

- Import any image: SVG, PNG, JPEG, WebP. Also audio.
- Assets live in the project folder with an id, tags, and an import record (`assets/<id>/` with the original, the processed data and a thumbnail).
- **At import**, the Rust side classifies the image and precomputes its animation data, cached with the asset:
  - **Line art**: centre-line strokes, ordered as a person would draw (outline before detail, big before small, roughly top to bottom, few pen lifts). Default animation: drawn with the pen.
  - **Flat illustration**: outline strokes plus colour regions. Default: outlines drawn, then regions filled with quick brush strokes, largest first.
  - **Photo, painting, scan, everything else**: default is the **diagonal reveal** below.
  - Optionally separate objects with the segmentation model, so a region can be revealed or referred to on its own.
- **Diagonal reveal** (the default for photos):
  - Broad marker strokes at 45°, starting by clipping the top-left corner and moving step by step to the bottom-right corner. Each stroke uncovers the band of the image under it.
  - Strokes alternate direction (down-left, then up-right) by default; one-way is a setting.
  - Each stroke wobbles slightly, has ragged edges, overlaps its neighbours so no gaps show, and overshoots the image edge (clipped).
  - Stroke width scales with the image: roughly 15 to 25 strokes for a full image.
  - Long middle strokes take a little longer than short corner strokes, like steady hand speed.
  - Settings: angle (start corner), width, duration, one-way or alternating, and a region (reveal only one object, with the rest dimmed).
- **Cleanup editor** for imported art: delete stray strokes, reorder, merge parts, fix fill regions.
- Code refers to assets by id: `asset("heart").draw()`, `asset("photo").reveal("diagonal", 1.5)`.

---

## 8. The editor app

- **Layout**: code editor (Monaco) on the left, preview on the right, timeline strip along the bottom, inspector and asset library as side panels.
- **Preview is a still, not playback.** When the cursor moves to a line, re-run the script if it changed, find that line's timeline entry, and render one frame at the moment it ends (a toggle switches to its start). Target: under 150 ms from keystroke to updated still for a typical scene.
- **Layout aids on the preview**: grid, safe margins, centre lines, an outline and name for each node with coordinates on hover, a faint ghost of where moving objects end up, and click-on-object to jump to the line that created it.
- **Timeline strip**: a ruled strip where each animation is a highlighter bar under its line; the current moment is a red pen mark; clicking a bar jumps to its line.
- **Inspector**: the selected node's properties as a handwritten definition list. Edits write back to the code where the value is a literal.
- **Narration**: drop in an audio file; Whisper produces word timestamps (disabled for now: import or tap them); `beat("word")` waits for that word. Show the waveform and words in the timeline strip.
- **Export**: frames rendered at full resolution in a hidden canvas, sent to Rust, piped into ffmpeg with the audio. Default 1920 × 1080, 30 fps, H.264. Show progress and allow cancelling.

---

## 9. Fonts

### 9.1 What to use now
The final handwriting fonts are **not ready yet**. For now, use **Notes Hand** (body) and **Notes Caps** (headings, capitals only) from `assets/fonts/`, as ordinary outline fonts:

| Font | Weight | Use at this size, relative to body text |
| --- | --- | --- |
| Notes Hand | 300 | 1.25 × |
| Notes Hand | 400 | 1 × (body) |
| Notes Hand | 600 | 0.85 × |
| Notes Hand | 700 | 0.67 × (subscripts, superscripts) |
| Notes Caps | 100 | 2.9 × (titles) |
| Notes Caps | 200 | 2.2 × |
| Notes Caps | 300 | 1.7 × |
| Notes Caps | 400 | 1.35 × |
| Notes Caps | 500 | 1.1 × |
| Notes Caps | 600 | 0.96 × |

Matching weight to size this way keeps every stroke at the same pen width: **0.078 × the rendered body size** (Notes Hand 400's measured stem is 0.0773 em). Write a helper that picks the right cut for any size, and draw every line in the app and videos at that same width.

**Interim write-on**: until stroke fonts exist, write text on by computing approximate centre lines from the outline glyphs (rasterise, skeletonise, trace into ordered polylines, then draw at the pen width), done once per glyph and cached. `reference/mirror-molecules/kit.py` shows a working Python version of this used for an earlier video. If that is too slow at first, a per-glyph wipe in reading order is an acceptable stopgap.

**Maths for now**: use Notes Hand for Latin letters and digits inside formulas, and KaTeX's own fonts for every other symbol, until the maths fonts arrive.

### 9.2 What the final fonts will have
Design the `strokefont` package so the real fonts drop in without code changes. The final set will be built from handwriting samples and will contain **pen paths, not just outlines**: for each glyph, its strokes as centre lines in drawing order and direction, optionally with timing from tablet recordings, plus metrics, anchors for accents, and kerning. It will cover:

- Latin letters in both cases, digits, punctuation, symbols, currency, quotes, dashes, all as redone from the best samples
- Accented letters for German, Spanish, French, Portuguese, Nordic, Central and Eastern European languages, Turkish and Vietnamese
- Greek, including the second forms of epsilon, theta, phi, rho, pi, kappa and the final sigma
- Ancient Greek: breathings, accents in every combination, iota subscript, diaeresis, archaic letters (digamma, stigma, koppa, sampi), numeral signs, lunate sigma
- Cyrillic (Russian, Ukrainian, Belarusian, Serbian, Macedonian)
- Tamil: all vowels, consonants and vowel signs, the pulli, every u and ū form, Grantha letters, numerals and symbols
- Pinyin tone marks and IPA symbols
- Maths: letters as written in formulas, operators, relations and their crossed-out forms, arrows, sets and logic, double-struck, script and fraktur letters, big operators at display and inline sizes, brackets at five heights with extensible pieces for taller ones, roots, accents and primes. They will be sized to KaTeX's metrics, so layout stays KaTeX's.
- Chemistry, physics and quantum notation
- Coding ligatures (arrows, equality signs and the like) and joined letter pairs (fi, fl, ffi)
- Experimental: about 30 Chinese characters with their stroke order
- A separate **diagram stroke library**: lines, arcs, circles, arrowheads, wedges, hatching, coils, waves, shapes and annotation marks, plus proportions for each diagram system

Proposed format (refine it): one JSON file per font and weight, with `unitsPerEm`, ascender and descender, and for each glyph `advance`, `strokes: [{ points: [[x, y], ...], t?: [...] }]`, `anchors`, `alternates`, and optional maths fields (italic correction, height, depth). Glyph clusters (Tamil, ligatures) are keyed by the shaped glyph id from HarfBuzz, not by character.

---

## 10. The app's visual style

The whole app follows the Notes Kit style, using `design/tokens.json` as the single source of truth for both the app and the videos.

- **Papers**: white `#FFFFFF`, charcoal `#25292B`, near-black `#121516`.
- **Pens**: nine accent pairs (ink and highlighter tint) per paper. Default cyan: ink `#2E7D8C`, tint `#D6EAEE`; text `#101516` on white.
- **Fonts**: Notes Hand for interface text, Notes Caps for headings and tabs, a normal monospace font for code.
- **Controls**:

| Control | Look |
| --- | --- |
| Panels and dividers | Paper sheets with pen-drawn edges and slightly wobbly ruled dividers |
| Buttons | The word with a highlighter swipe behind it for the main action; just a pen underline for secondary ones |
| Checkboxes and toggles | A hand-drawn black box, with a coloured tick that runs out of the corner |
| Sliders | A pen line with a small hand-drawn dot as the handle |
| Tabs | Notes Caps words; the active one highlighted |
| Asset library | Items pinned or taped to the page, each with its handwritten name |
| Menus, tooltips, dialogs | Pen-framed notes, slightly rotated, like sticky notes |
| Icons | A small hand-drawn set at the pen width |
| Tables | A closed black-pen grid, lines that drift slightly and just cross at the corners, headings in the pen colour, values in black |

- **Code editor theme**: monospace code; keywords and numbers in the pen colour; comments in Notes Hand; operators in the quiet colour.
- **Restraint**: interface text never below 14 px; no hover animations that redraw controls (one pen stroke drawing in when a panel opens is fine); respect the system's reduce-motion setting; text contrast at least 4.5:1 on its paper in every theme; a "plain mode" that switches the chrome to an ordinary font while content stays handwritten.
- Reuse the pen-drawing approach from `design/notes-kit/bundle.js` and `reference/obsidian-theme.css` (wobbly lines as SVG masks, hand-drawn boxes, highlighter swipes, checkboxes, tables).

---

## 11. Phases

Each phase ends with something usable, screenshots, and a short note of deviations.

| Phase | Build | Done when |
| --- | --- | --- |
| 0 | Repo, Tauri + React shell, tokens package, fonts loaded, the core `ui` controls in the Notes Kit style | The empty app opens in all three papers, with every control on a test page |
| 1 | Engine core: scene model, timeline with source locations, `stateAt(t)`, Canvas renderer for pen paths and text; Monaco editor; click a line to see the still at that moment; layout aids | Editing a script updates the still in under 150 ms; clicking an object jumps to its line |
| 2 | Pen renderer in full: one pen width, wobble, write-on, erase, highlighter swipe, arrows, boxes, circles; interim text write-on | A title, a paragraph and a few shapes write themselves convincingly |
| 3 | Export through ffmpeg with audio | A 2-minute test exports at 1080p30, identical to the previews |
| 4 | Component system, the 33 ported components, save-as-component | A scene built only from library components, and one new merged component |
| 5 | Equation and graph builders | The quadratic formula writes itself; a supply curve shifts and the equilibrium moves |
| 6 | Asset library: import, classification, diagonal reveal, line-art drawing, cleanup editor | A photo reveals diagonally; a line drawing draws itself |
| 7 | Chemistry builders: skeletal, Lewis, mechanism arrows | Butan-2-ol from SMILES with a wedge, and an SN2 mechanism with curly arrows |
| 8 | Narration sync, then timelines, box-and-arrow diagrams, maps, circuits | A narrated scene where animations land on the spoken words |

---

## 12. What is in this pack

| Path | What it is |
| --- | --- |
| `SPEC.md` | This file |
| `assets/fonts/` | Notes Hand (300, 400, 600, 700) and Notes Caps (100 to 600), TTF and WOFF2 |
| `design/tokens.json` | Colours for three papers and nine pens, type styles, spacing, radius |
| `design/notes-kit/` | The Notes Kit component library: `bundle.js` (pen-drawing helpers and 33 components), `bundle.css`, `index.d.ts`, a README per component |
| `reference/obsidian-theme.css` | The Obsidian theme in this style: pen masks, tables, checkboxes, callouts, code blocks |
| `reference/mirror-molecules/` | Python prototype that made an earlier handwritten video: skeleton write-on of the fonts, scene timing, molecules with RDKit, video assembly |
| `tools/font-builder/` | The Python scripts that traced and cut the current fonts, for reference; paths inside are from the original machine |
