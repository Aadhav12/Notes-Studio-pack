# Tetrahedral centre

A carbon with two flat bonds, one wedge and one dashed bond.

```ts
const c = s.add(tetraCentre({ top: "OH", left: "CH~3~", back: "H", front: "C~2~H~5~" , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `carbon`, `bonds`, `labels`, `caption`.
