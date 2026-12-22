# Pie chart

Slices told apart by ink, tint, shading and blank paper.

```ts
const c = s.add(pieChart({ data: [{ label: "R", value: 3 }, { label: "S", value: 5 }, { label: "other", value: 2 }] , at: [160, 160] }));
yield* c.enter();
```

Also takes `at`, `size`, `accent`, `opacity` and `name`. Parts: `outline`, `slices`.
