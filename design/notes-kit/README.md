# Notes Kit

Handwritten study notes as a set of parts. The lettering is traced from Adav's own chapter notes, and every line is drawn with a slight wobble, so charts, lists and structures look like they came from the same pen.

## Writing

- Explain one idea at a time in plain, short sentences: “Skip every CH₃ and CH₂. Their hydrogens are identical.”
- Titles are in capitals and say what the slide shows: “MIRROR TWINS SHARE ALMOST EVERY PROPERTY”.
- Use British spelling: centre, colour, polarised.
- Colour a key term the first time it appears, then leave it in `text`.
- Give sources in `quiet` at the bottom.

## Look

- **Paper.** Plain `paper`, no boxes or shadows. Content sits straight on the page. There are three papers: white, charcoal and near-black.
- **Two inks.** `text` for writing and atoms, `ink` for headings, labels, arrows and second bond lines.
- **One highlighter.** `tint` goes behind the thing to notice. One or two swipes a slide. If the tint means something, such as a group that moves, keep that meaning across the whole slide.
- **One accent at a time.** Nine are available: cyan, magenta, yellow, green, red, blue, purple, orange, graphite. Pick one per deck.
- **One pen.** Every stroke is the same width: .078em of the body size, so about 1.6px at 20px text and 3px at 38px. That covers letters, table lines, boxes, arrows and underlines. Round ends, slightly uneven, never ruler-straight. Never thicken text to make it stand out: use `ink` or the highlighter.
- **Shading.** Show the important part with pencil hatching, not a stronger colour.

## Type

- Notes Caps for every heading, at every level, always in capitals.
- Both fonts come in several cuts so the pen stays the same width as the size changes. Match the weight to the size, measured against body text: Notes Caps 100 at 2.9 times, 200 at 2.2, 300 at 1.7, 400 at 1.35, 500 at 1.1 and 600 at 0.96. Notes Hand 300 at 1.25 times, 400 at 1, 600 at 0.85 and 700 at 0.67 (subscripts).
- Notes Hand for everything else. Common letters have three versions that rotate.
- Both fonts cover German, Spanish and French: ä ö ü ß ñ é è ç ¿ ¡ and similar. Other scripts fall back to Trebuchet MS.

## Icons

There are no icon files. Ticks, circles, arrows and boxes are drawn with the same pen inside the components.

## Using the components

`components/bundle.js` defines `window.NotesKit`. Each component is a function that takes props and returns HTML. It needs `tokens.css`, `components/bundle.css` and the font files.

```js
el.innerHTML = NotesKit.StepList({ steps: [{ text: 'Rank the groups.' }], accent: 'blue' });
```

- Every component takes `accent`, `size` and `still`. Sizes are in em, so `size: 36` suits a 1920px slide.
- In any text, `[[term]]` colours, `==term==` highlights, `~2~` is a subscript and `^2^` a superscript.
- Lines draw themselves when a component appears. `still: true` turns that off, and so does the reader's reduced-motion setting.
- Slides can't run scripts. For a slide, render the component once with `still: true`, then place its SVG and type its words as real text.

| Group | Components |
| --- | --- |
| Text | SectionTitle, KeyNumber, Callout, Highlight, Divider, LabelArrow |
| Lists | StepList, DefinitionList, BulletList, Checklist, Compare, DataTable |
| Progress | ProgressBar, ProgressRing, StepTracker, Rating, StatusTag |
| Charts | BarChart, DotStack, LineChart, PieChart, SplitBar, NumberLine |
| Diagrams | Timeline, FlowSteps, Cycle, Equation |
| Chemistry | Reaction, TetraCentre, MirrorPair, SkeletalFormula |
| Study | Flashcard, Quiz |
