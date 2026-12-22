# Notes Studio

Explainer videos written in code, in a hand-drawn study-notes style. `SPEC.md` is the brief.
Phases 0 to 2 are built. The **Pen test** tab plays a demo of the pen and shows every letter with its stroke order.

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

## Layout

| Folder | What it holds |
| --- | --- |
| `apps/desktop` | Tauri shell and React interface |
| `packages/engine` | scene model, timeline, `stateAt`, compile step, pen geometry, canvas renderer |
| `packages/strokefont` | stroke-font format, HarfBuzz shaping, cut-for-size table |
| `packages/tokens` | generated from `design/tokens.json` |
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
