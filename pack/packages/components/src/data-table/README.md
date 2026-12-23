# Table

A hand-ruled grid with one row picked out.

```ts
const c = s.add(dataTable({ columns: ["Isomer", "Boiling point", "Rotation"], rows: [["R", "99 °C", "-13°"], ["S", "99 °C", "+13°"]], highlight: 1, caption: "butan-2-ol" , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `grid`, `rows`, `caption`.
