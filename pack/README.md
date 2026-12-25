# Notes Studio

Explainer videos written in code, in a hand-drawn study-notes style. `SPEC.md` is the brief.
Phases 0 to 8 are built. The **Pen test** tab plays a demo of the pen and shows every letter with its stroke order.

## Run it

```powershell
npm install
```

```powershell
npm run app
```

`npm run dev` serves the interface alone in a browser at http://localhost:1420 (no file open or save).
`npm run trace` rebuilds the stroke fonts in `assets/strokes`.
`npm test` and `npm run typecheck` check the code. `npm run tokens` regenerates the colour and size tokens.

## Videos

A video is a folder. **Save** asks for its name and makes it with `main.ts`, `drawings/` and `scenes/` inside
(and `components/` when you save one). **Open** takes that folder. Save as (Ctrl+Shift+S) copies the whole video.
Only assets are shared between videos.

## Export

**Export** in the editor makes a 1920 × 1080 H.264 MP4 at 24, 25, 30 or 60 frames a second, with an optional
audio file (padded with silence, or cut, to the length of the picture). It uses the ffmpeg that `tools/ffmpeg.mjs`
copies into the app from your computer the first time you run or build it; set `FFMPEG` to choose another.

H.264 stores colour at half resolution, so the edges of thin coloured lines are slightly softer than in the preview.
A GPL build of ffmpeg brings the GPL's terms with it if you share the app.

## Components

A script imports them from `@notes/components`. There are 33, each with `enter()`, `exit()`, named
`parts` and a README in `packages/components/src`. Flashcards also have `turn()` and quizzes `reveal()`.

- **Library tab**: every component drawing itself, with its code and settings. **Add to my scene** writes
  it into the script after the statement the cursor is in, in free space on the page.
- **Save as component**: shift-click objects in the preview, then save them under a name. The file goes
  in the video's `components` folder; save the video first. Text becomes a setting
  (`text1`, `text2`, ...); loops, variables and animations made in the script are not kept. A shift-click
  picks a whole component, not one of its parts.

Text takes `[[colour]]`, `==highlight==`, `~subscript~` and `^superscript^`; write a backslash before a
mark to show it literally.

Simpler than they will be: the equation is one fraction, charts have no automatic ticks, and molecules
take hand-written points (builders are Phase 5, SMILES Phase 7). The inspector panel is not built.

## Builders

`eq()` and `graph()` are imported from `@notes/studio`; the Guide tab has a worked script for each.

- **Equations:** KaTeX does the layout and its boxes are read without a browser. Symbols are the filled
  outlines of KaTeX's fonts (ordinary LaTeX), wiped on in reading order. Hand-drawn replacements are to
  go in `packages/builders/src/mathfonts.ts`. `morph()` slides symbols that stay. Stretchy marks
  (underbrace, long arrows) are refused with a message. This relies on KaTeX's internal
  `__renderToHTMLTree`, so upgrade KaTeX with the tests.
- **Graphs:** `curve.to(f)` moves a curve with its label, guides and crossing points. Shading does not
  move, and axis ranges and ticks are fixed once made.

## Assets

Imported colours (not photos) become shades of the video's pen, by lightness, with greys kept grey
(`packages/tokens/src/swatch.ts`). Cleanup can choose another shade.

The Assets tab imports SVG, PNG, JPEG, WebP and sound files into `assets/<id>/` in the app's data folder, shared by every video.
`asset("id")` draws line art with the pen, draws then brush-fills flat art, and uncovers photos with the
diagonal reveal (`packages/engine/src/reveal.ts`).

Differences from the spec: pictures are processed in the app with our own code, not in Rust with OpenCV;
there is no segmentation model, so a `region` is a rectangle you give; sounds are stored and played but
scripts cannot use them yet (narration is Phase 8).

## Chemistry

`molecule(smiles)` draws a skeletal formula, `lewis(smiles)` every atom, bond and lone pair, and
`curly(from, to)` a mechanism arrow between them. RDKit (WebAssembly) reads the SMILES and lays the
atoms out (`packages/builders/src/chem.ts`). `lewis` takes SMILES, not a molecular formula.

## Narration

Press Narration in the Editor, choose a recording, then import word timings (SRT, VTT or JSON) or tap
them by ear. `beat("word")` waits for that word. The path and timings are kept in
`<script>.narration.json` beside the script; the recording itself is not copied.

**Time the words automatically** is disabled for now: the app has no speech recognition (Whisper).

To build an installer, run `npx tauri build --no-bundle` from `apps/desktop`, then NSIS's
`makensis tools/installer.nsi`. The setup file lands in `apps/desktop/src-tauri/target/release/`.

## Diagrams

`lanes`, `diagram` (laid out by ELK), `map` (Natural Earth through d3-geo) and `circuit`, in
`packages/builders`. State borders come from Natural Earth's 1:50m file, shrunk by `tools/states.mjs`,
and cover only the large countries in it.

The hand-made Science components (equation, reaction, tetrahedral centre, mirror pair, skeletal
formula) are replaced by the builders: hidden from the Library, still importable by old scripts.

## Maths in text

`$...$` inside any text is typeset as LaTeX (KaTeX, as `eq()` is) and written with the line.

## Rows and columns

`row()` and `column()` lay objects out with a `gap` and an `align`; `spacer(n)` sets one space exactly, and
`spacer()` fills what is left of a `width` or `height`. See the Guide tab.

## Scenes and drawings

`video(name, scenes)` plays several `scene()`s as one video, clearing the page between them.
`drawing()` makes a picture of several objects that is placed as one; colours named `primary`,
`tint`, `text` and so on follow the paper and pen. Either can live in its own file, in the video's `scenes`
or `drawings` folder (the **Files** button makes and opens them). Inside a
drawing, coordinates are used as written: `[0, 0]` is its top left, the point `at` places. Give it
`{ size: [width, height] }` and the preview outlines that box.
**Add to Assets**, shown while a drawing's own file is open, keeps a copy that any video can place with `asset("name")`.

```ts
import { video } from "@notes/studio";
import intro from "./scenes/intro";

export default video("Lesson", [intro]);
```

## Guide

The **Guide** tab explains how to use the app. Its text is `apps/desktop/src/guide/content.ts`; update it in
every phase. The window opens maximized and F11 makes it full screen.

## Layout

| Folder | What it holds |
| --- | --- |
| `apps/desktop` | Tauri shell and React interface |
| `packages/engine` | scene model, timeline, `stateAt`, compile step, pen geometry, canvas renderer |
| `packages/strokefont` | stroke-font format, HarfBuzz shaping, cut-for-size table |
| `packages/tokens` | generated from `design/tokens.json` |
| `packages/builders` | equation and graph builders |
| `packages/assets` | picture import: classification, line tracing, colour areas, cleanup edits |
| `packages/components` | the components a script can import |
| `packages/ui` | the Notes Kit controls |

## Differences from the spec

- **Text stays as pen lines** after writing, so it looks a little plainer than the fonts.
- **Stroke fonts** are traced from the outline fonts (`npm run trace`), keyed by HarfBuzz glyph id, and each
  JSON file names (with a hash) the TTF it was made from. To correct a letter, add its strokes to
  `tools/stroke-fixes.json` under the family and glyph name (font units, y up), then run the trace again.
- **Source locations** come from a TypeScript compiler transform (the spec suggested esbuild or SWC).
- **Interface body text** is 17 px, so the 0.85x cut stays above 14 px.
- **Rust** is 1.91, so `Cargo.toml` sets `rust-version` and Cargo picks crate versions that support it.
- **Not built yet:** image, mask and component nodes; narration (`beat()` takes its times from the scene options);
  morphing between stroke sets (Phase 5) and image reveals (Phase 6).
- **Added:** a basic timeline strip, which the spec describes but assigns to no phase.
