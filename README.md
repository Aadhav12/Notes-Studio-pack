# Notes Studio

Explainer videos written in code, in a hand-drawn study-notes style. `SPEC.md` is the brief.
Phases 0 and 1 are built.

## Run it

```powershell
npm install
```

```powershell
npm run app
```

`npm run dev` serves the interface alone in a browser at http://localhost:1420 (no file open or save).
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

- **Text write-on** is a letter-by-letter wipe until the pen writes it (Phase 2).
- **Fonts are outlines,** so sizes far from the cuts in the table have a slightly different stroke.
- **Stroke fonts** are keyed by HarfBuzz glyph id, so each JSON file names (with a hash) the TTF it was made from.
- **Source locations** come from a TypeScript compiler transform (the spec suggested esbuild or SWC).
- **Interface body text** is 17 px, so the 0.85x cut stays above 14 px.
- **Rust** is 1.91, so `Cargo.toml` sets `rust-version` and Cargo picks crate versions that support it.
- **Not built yet:** image, mask and component nodes; narration (`beat()` takes its times from the scene options);
  highlighter swipe, erase styles and morphing in videos (Phases 2 to 6).
- **Added:** a basic timeline strip, which the spec describes but assigns to no phase.
